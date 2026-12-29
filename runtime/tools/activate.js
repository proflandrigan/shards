'use strict';
const fs = require('fs');
const path = require('path');
const { defineTool } = require('../registry');
const { coreDir, loadAgents, readPersonaSummary } = require('../agents');
const { pushFrame, parkedElsewhere, stackNames, fmtStack } = require('../stack');
const { wayToProject } = require('../gates/machine');

const { PROJECT_RE } = require('../project');

module.exports = defineTool({
  name: 'activate',
  description: 'Activate an agent. mode=switch pushes a frame and adopts its persona (returns persona summary and output dir); mode=consult consults the agent without pushing a frame or holding gates.',
  inputSchema: {
    type: 'object',
    properties: {
      agent: { type: 'string', minLength: 1 },
      mode: { type: 'string', enum: ['switch', 'consult'] },
      project: { type: 'string' },
      entry: { type: 'string' },
    },
    required: ['agent', 'mode'],
    additionalProperties: false,
  },
  async handler(args, ctx) {
    const agents = loadAgents(coreDir());
    const agent = agents.get(args.agent);
    if (!agent || agent.error) {
      const valid = [...agents.values()].filter((a) => !a.error).map((a) => a.id);
      throw new Error(`Unknown agent "${args.agent}". Valid agents: ${valid.join(', ')}`);
    }
    const allowed = (agent.activation || []).filter((m) => m === 'switch' || m === 'consult');
    if (!allowed.includes(args.mode)) throw new Error(`Agent ${agent.id} cannot be activated in mode "${args.mode}". Allowed modes: ${allowed.join(', ') || '(none)'}`);
    if (args.project !== undefined && !PROJECT_RE.test(args.project)) throw new Error(`Invalid project name ${JSON.stringify(args.project)}: must match ${PROJECT_RE}`);

    if (args.mode === 'consult') {
      const entries = agent.consult_entries || {};
      const consultEntries = {};
      for (const [k, v] of Object.entries(entries)) consultEntries[k] = `agents/${path.basename(agent.dir)}/${v}`;
      let entry;
      if (args.entry !== undefined) {
        if (!Object.prototype.hasOwnProperty.call(consultEntries, args.entry)) throw new Error(`Invalid entry "${args.entry}" for ${agent.id}. Valid entries: ${Object.keys(consultEntries).join(', ') || '(none)'}`);
        entry = consultEntries[args.entry];
      }
      return { data: { agent: agent.id, mode: 'consult', consult_entries: consultEntries, entry: entry || null, persona_summary: { path: agent.personaSummaryPath }, note: 'consult does not hold gates' } };
    }

    // switch
    const frames0 = ctx.state.read('frames').frames || [];
    if (frames0.length && frames0[frames0.length - 1].agent === agent.id) throw new Error(`Agent ${agent.id} is already active (stack ${fmtStack(frames0)})`);

    let outputDir = null;
    let outputDirTemplate = null;
    let created = false;
    if (agent.output_dir) {
      // A fixed output_dir (no {project}, e.g. shards/academic_reports/) resolves without a project,
      // but is not created on switch: those agents write files only on request, so the folder appears
      // with the first file instead of as an empty directory.
      const fixed = !agent.output_dir.includes('{project}');
      if (args.project || fixed) {
        const rel = fixed ? agent.output_dir : agent.output_dir.replace('{project}', args.project);
        const root = path.resolve(ctx.root);
        const abs = path.resolve(root, rel);
        if (abs !== root && !abs.startsWith(root + path.sep)) throw new Error(`Output directory escapes project root: ${rel}`);
        if (!fixed && !fs.existsSync(abs)) { fs.mkdirSync(abs, { recursive: true }); created = true; }
        outputDir = rel;
      } else {
        outputDirTemplate = agent.output_dir;
      }
    }

    const frame = await pushFrame(ctx.state, { agent: agent.id, project: args.project });
    const frames = ctx.state.read('frames').frames || [];
    let reground = '';
    try {
      const fn = ctx.reground || require('../reground').regroundHook;
      const r = await fn('activate', { root: ctx.root, sessionKey: ctx.sessionKey, agent: agent.id, mode: 'switch', frame });
      reground = (r && r.text) || '';
    } catch (_) { /* reground is best-effort */ }
    // Re-entry: suspended gates left behind by an earlier frame of this agent reappear here.
    // Only those of this project can be resumed here (gate_resume refuses the others).
    const gatesObj = ctx.state.read('gates').gates || {};
    const suspended = Object.values(gatesObj).filter((g) => g && g.status === 'suspended' && g.agent === agent.id);
    const elsewhere = suspended.filter((g) => parkedElsewhere(g, frame));
    const suspendedGates = suspended.filter((g) => !elsewhere.includes(g)).map((g) => g.id);
    const data = {
      agent: agent.id, mode: 'switch', frame,
      persona_summary: { path: agent.personaSummaryPath, content: readPersonaSummary(agent) },
      output_dir: outputDir, output_dir_created: created, stack: stackNames(frames), reground,
    };
    if (suspendedGates.length) {
      data.suspended_gates = suspendedGates;
      data.state_summary = { agent: agent.id, suspended_gates: suspendedGates };
      // Resuming a gate gives a frame without a project the gate's, so only one project's gates can be resumed here.
      const here = suspended.filter((g) => suspendedGates.includes(g.id));
      const choose = !frame.project && new Set(here.map((g) => g.project).filter(Boolean)).size > 1;
      data.note = choose
        ? `Suspended gates of several projects belong to this agent: ${here.map((g) => `${g.id} (${g.project ? `project ${g.project}` : 'no project'})`).join(', ')}. Ask the user which project to work on, then call gate_resume(id) for its gate: that sets your project. A fresh user confirmation message is then required.`
        : `Suspended gate(s) ${suspendedGates.join(', ')} belong to this agent: call gate_resume(id) for each before continuing; a fresh user confirmation message is then required.`;
    }
    if (elsewhere.length) {
      data.note = [data.note, ...elsewhere.map((g) => `Suspended gate ${g.id} belongs to this agent in project ${g.project}: tell the user. To resume it, ${wayToProject(frames, gatesObj, g)}.`)].filter(Boolean).join(' ');
    }
    if (outputDirTemplate) data.output_dir_template = outputDirTemplate;
    return { data };
  },
});
