'use strict';
// Rule 7: Shards subagents never stop at a host permission prompt.
// A subagent that Shards deployed was approved at the gate that launched it (the plan, task list, fan-out or
// review run). For such a subagent the PreToolUse hook decides every call it can classify, with allow or deny,
// so nothing waits on a prompt the user cannot see in context. A deny tells the subagent to return the action
// to its caller under "Open questions for the caller" (or open_questions in a worker result).
//
// Who counts (roleOf): a worker bound to a fan-out, task or review lease (both hosts); a Claude Code consultant,
// verifier or unclaimed worker (agent_type `shards:<id>-<entry>`, entry one of CONSULT_ENTRIES, including the
// merged `shards:<id>-consult`, or the shared verifier `shards:verify`); or a Claude Code
// lead (agent_type `shards:<id>`, the bare agent name that {{lead}}, {{review_lead}} and DIVERGE/AR branches run
// under). Other subagents keep the host's permission settings.
//
// Write scope: a bound worker, its slice (rule 6 checks it); a consultant, its scratch dirs (.shards/review/,
// .shards/branches/, .shards/worktrees/ at any depth); a lead, the project (it owns its workstream deliverables)
// except Shards internals under .shards/ other than those scratch dirs. Rule 3 still keeps unbound callers out of
// fan-out slices and stops them while a gate is pending.
//
// Applies only after every rule in enforce.js has run and returned nothing (rules 1-6 still win).
//   allow: Shards MCP tools (gate tools are already denied by rule 5); read-only tools (Read, Glob, Grep, LS,
//          NotebookRead, WebSearch, WebFetch); Bash that is a pipeline of read-only commands; Bash that runs
//          code (tests, scripts, build tools); writes whose every target is known, literal and in its write scope.
//   deny:  outward or hard-to-reverse actions (git push, package install or publish, a prod target, network
//          transfer, remote shells), writes outside scope or with targets the shell would expand, and any other
//          Bash it cannot classify as safe.
//   spawn: the Researcher may start only its own find/check helpers (allow); any other agent is denied.
//   host:  other tools (Agent from any other subagent, TodoWrite, Skill, non-Shards MCP tools) keep the host's own settings; the
//          external-write guard (rule 0) still covers declared MCP write tools.
const path = require('path');

const READ_TOOLS = new Set(['Read', 'Glob', 'Grep', 'LS', 'NotebookRead', 'WebSearch', 'WebFetch']);
const EDIT_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'apply_patch']);
const SCRATCH_RE = /(^|\/)\.shards\/(review|branches|worktrees)\//;
const SHARDS_TOOL_RE = /^mcp__.*shards.*__/i;

const CONSULT_ENTRIES = /-(advise|arbiter|find|check|final_review|design_review|code_review|review|service|critique|verify|worker|consult)$/;
// The Researcher reads untrusted web pages, so a page must not be able to talk it into starting an agent that can write.
// Its general subagent may start only its own read-only helpers; the helpers start nothing.
const SPAWN_TOOLS = new Set(['Agent', 'Task']);
const RESEARCHER_RE = /^shards:researcher(-(find|check|consult))?$/i;
const RESEARCHER_HELPER_RE = /^shards:researcher-(find|check|consult)$/i;

const SHARED_CONSULTANTS = new Set(['verify']);

// 'worker' | 'consult' | 'lead' | null (not a Shards subagent)
function roleOf(n, bound) {
  if (!n.agentId) return null;
  if (bound) return 'worker';
  const m = /^shards:(.+)$/i.exec(String(n.agentType || ''));
  if (!m) return null;
  return SHARED_CONSULTANTS.has(m[1].toLowerCase()) || CONSULT_ENTRIES.test(m[1]) ? 'consult' : 'lead';
}
const shardsSubagent = (n, bound) => roleOf(n, bound) !== null;

// Outward or hard-to-reverse actions a subagent must hand back to its caller. Checked per command segment
// (including inside $(..) and backticks) on the program actually run, after env/wrapper prefixes are stripped.
const REMOTE_PROGS = new Set(['curl', 'wget', 'twine', 'docker', 'podman', 'kubectl', 'helm', 'terraform', 'pulumi', 'ssh', 'scp', 'sftp', 'ftp',
  'nc', 'ncat', 'netcat', 'socat', 'telnet', 'aws', 'gcloud', 'gsutil', 'az', 'gh', 'glab', 'heroku', 'vercel', 'netlify', 'flyctl']);
const PKG_SUBS = {
  npm: /^(install|i|ci|add|remove|rm|uninstall|update|up|upgrade|publish|link|unpublish|deprecate)$/,
  pnpm: /^(install|i|add|remove|rm|uninstall|update|up|upgrade|publish|link)$/,
  yarn: /^(install|add|remove|upgrade|up|publish|link)$/,
  pip: /^(install|uninstall)$/, pip3: /^(install|uninstall)$/, pipx: /^(install|uninstall|upgrade)$/,
  uv: /^(add|remove|sync|publish|pip|tool)$/, poetry: /^(add|remove|install|update|publish|sync)$/,
  cargo: /^(install|uninstall|publish|add|remove|update)$/, gem: /^(install|uninstall|update|push)$/,
  conda: /^(install|remove|update|create)$/, mamba: /^(install|remove|update|create)$/,
  bundle: /^(install|update|add|remove)$/, composer: /^(install|update|require|remove)$/,
  brew: /./, apt: /./, 'apt-get': /./, yum: /./, dnf: /./, apk: /./,
  dbt: /^deps$/, go: /^(get|install)$/, dotnet: /^(publish|add|tool|nuget)$/,
};

function outward(cmd) {
  const W = require('./writes');
  const src = W.stripHeredocs(cmd);
  if (/\/dev\/(tcp|udp)\//.test(src)) return 'a network socket';
  if (/(--target[\s=]+|\s-t\s+)['"]?prod/i.test(src)) return 'a prod target';
  for (const g of W.gitInvocations(src)) if (g.sub === 'push' || g.sub === 'send-email') return 'git push';
  const check = (text, depth) => {
    for (const seg of W.parse(text)) {
      const words = W.commandWords(seg);
      if (!words.length) continue;
      const prog = path.basename(words[0]);
      if (REMOTE_PROGS.has(prog)) return `${prog} (a remote, network or infrastructure command)`;
      const args = words.slice(1).filter((a) => !a.startsWith('-'));
      if (/^python[\d.]*$/.test(prog) && words[1] === '-m' && /^pip[\d.]*$/.test(words[2] || '') && /^(install|uninstall)$/.test(words[3] || '')) return 'a package install';
      const key = /^pip[\d.]*$/.test(prog) ? 'pip' : prog; // pip3.11 and friends
      if (PKG_SUBS[key] && args.length && PKG_SUBS[key].test(args[0])) return `${prog} ${args[0]} (a package install or publish)`;
      if (prog === 'rsync' && args.some((a) => /^[^/]*:/.test(a))) return 'a remote rsync';
    }
    if (depth < 4) for (const inner of W.substitutions(text).inner) { const r = check(inner, depth + 1); if (r) return r; }
    return null;
  };
  return check(src, 0);
}

// Read-only programs for pipelines, beyond the auto-verify allowlist (which takes single commands only).
// Each segment is checked on its own; a segment with a redirect, substitution or a write flag fails.
const READ_PROGS = new Set(['grep', 'egrep', 'fgrep', 'rg', 'jq', 'tree', 'pwd', 'which', 'du', 'df', 'diff', 'cut', 'tr', 'nl',
  'basename', 'dirname', 'realpath', 'date', 'sort', 'uniq', 'echo', 'printf', 'true', 'column', 'xxd', 'od', 'md5sum', 'sha256sum', 'shasum']);
// Flags that make an otherwise read-only program write a file, run another program or change the system.
// A value argument can be miscounted as a positional; that errs towards deny.
const SEG_WRITE_FLAGS = {
  sort: (a) => a.some((x) => x === '-o' || /^-[A-Za-z]*o/.test(x) || x.startsWith('--output') || x.startsWith('--compress-program')),
  uniq: (a) => a.filter((x) => !x.startsWith('-')).length > 1,
  rg: (a) => a.some((x) => x === '--pre' || x.startsWith('--pre=') || x.startsWith('--hostname-bin')),
  xxd: (a) => a.filter((x) => !x.startsWith('-')).length > 1, // xxd [opts] infile outfile
  tree: (a) => a.some((x) => /^-[A-Za-z]*[oR]/.test(x) || x.startsWith('--output')),
  date: (a) => a.some((x) => /^-[A-Za-z]*s/.test(x) || x.startsWith('--set') || /^\d/.test(x)), // date -s / date MMDDhhmm
};

function readOnlyPipeline(cmd) {
  const allow = require('../../runtime/lib/auto-allowlist');
  if (allow.isAutoApprovable('Bash', { command: cmd })) return true;
  if (/[`<>]|\$\(/.test(cmd)) return false;
  const masked = allow.maskQuotedRegions(cmd);
  if (masked.length !== cmd.length) return false;
  const segs = []; let start = 0;
  const re = /&&|\|\||[;|\n]/g; let m;
  while ((m = re.exec(masked))) { segs.push(cmd.slice(start, m.index)); start = m.index + m[0].length; }
  segs.push(cmd.slice(start));
  if (/(^|[^&])&([^&]|$)/.test(masked)) return false; // a lone & backgrounds a command
  return segs.every((raw) => {
    const s = raw.trim();
    if (!s) return true;
    if (allow.isAutoApprovable('Bash', { command: s })) return true;
    const words = s.split(/\s+/);
    if (!READ_PROGS.has(words[0])) return false;
    const chk = SEG_WRITE_FLAGS[words[0]];
    return !(chk && chk(words.slice(1)));
  });
}

const LINK_FLAG_RE = /^(-[A-Za-z]*[slaPdH]|--(link|symbolic-link|archive|no-dereference|preserve=links|dereference-command-line))/;
// Heredoc bodies are data, not commands: drop them when the shell will not expand them (quoted delimiter, or a body
// with no $, backtick or backslash). A heredoc that would expand is left in place, so the expansion check rejects it.
function stripInertHeredocs(cmd) {
  return cmd.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n([\s\S]*?)\n[ \t]*\2[ \t]*(?=\n|$)/g,
    (all, q, _d, rest, body) => (q || !/[$`\\]/.test(body) ? `<<HEREDOC${rest}` : all));
}

const EXPANDS = /[$`{}~*?[\]]/;

// Links out of the slice: ln, or cp/mv with a link flag.
function makesLinks(cmd) {
  const W = require('./writes');
  return W.parse(W.stripHeredocs(cmd)).some((seg) => {
    const words = W.commandWords(seg);
    const prog = path.basename(words[0] || '');
    return prog === 'ln' || ((prog === 'cp' || prog === 'mv') && words.slice(1).some((a) => LINK_FLAG_RE.test(a)));
  });
}

function relIn(root, p) {
  const rel = path.relative(root, p).split(path.sep).join('/');
  return rel && rel !== '..' && !rel.startsWith('../') && !path.isAbsolute(rel) ? rel : null;
}
function inScratch(root, p) {
  const rel = relIn(root, p);
  return !!rel && SCRATCH_RE.test(rel);
}
// A lead writes anywhere in the project except Shards internals (.shards/state, events, knowledge, ...).
function inLeadScope(root, p) {
  const rel = relIn(root, p);
  return !!rel && (SCRATCH_RE.test(rel) || !/(^|\/)\.shards(\/|$)/.test(rel));
}
function inScope(role, root, paths) {
  if (role === 'worker') return true; // rule 6 already denied out-of-slice targets
  const f = role === 'lead' ? inLeadScope : inScratch;
  return paths.every((p) => f(root, p));
}
const scopeMsg = (role) => (role === 'lead'
  ? 'a lead subagent writes inside the project, never in Shards internals under .shards/ (other than .shards/review/, .shards/branches/ or .shards/worktrees/).'
  : 'a consultant or unclaimed worker writes only in its scratch dir (.shards/review/, .shards/branches/ or .shards/worktrees/); a worker with a lease_id claims it first.');

const RETURN = 'Put it under "Open questions for the caller" (or open_questions in a worker result) and return.';

// -> {allow} | {deny} | null (host decides)
function subagentPolicy(n, w, { root, bound }) {
  const role = roleOf(n, bound);
  if (!role) return null;
  const tool = n.toolName || '';
  if (SHARDS_TOOL_RE.test(tool)) return { allow: 'shards: Shards tool from an approved subagent' };
  if (SPAWN_TOOLS.has(tool) && RESEARCHER_RE.test(String(n.agentType || ''))) {
    const helper = !RESEARCHER_HELPER_RE.test(n.agentType) && RESEARCHER_HELPER_RE.test(String((n.toolInput || {}).subagent_type || ''));
    if (helper) return { allow: 'shards: a Researcher helper that only finds or checks sources' };
    return { deny: `shards: the Researcher subagent starts only shards:researcher-find and shards:researcher-check helpers, and a helper starts none. ${RETURN}` };
  }
  if (READ_TOOLS.has(tool)) return { allow: 'shards: read-only tool from an approved subagent' };
  if (EDIT_TOOLS.has(tool)) {
    if (role === 'worker') return null; // rule 6 already allowed or denied it
    if (!w.unknown && w.paths.length && inScope(role, root, w.paths)) return { allow: `shards: ${role} subagent write inside its scope` };
    return { deny: `shards: ${scopeMsg(role)} ${RETURN}` };
  }
  if (tool !== 'Bash') return null;
  const cmd = String((n.toolInput || {}).command || '').trim();
  if (!cmd) return null;
  const out = outward(cmd);
  if (out) return { deny: `shards: subagents do not run ${out}; the caller decides. ${RETURN}` };
  if (!w.write && !w.exec) {
    if (readOnlyPipeline(cmd)) return { allow: 'shards: read-only command from an approved subagent' };
    return { deny: `shards: this command is not on the subagent's approved list (read-only commands, tests and scripts, writes inside its own paths). ${RETURN}` };
  }
  if (w.write) {
    if (w.unknown || !w.paths.length) return { deny: `shards: a write target could not be determined. Use explicit literal paths, or ${RETURN.charAt(0).toLowerCase()}${RETURN.slice(1)}` };
    if (makesLinks(cmd)) return { deny: `shards: subagents do not create links (ln, cp/mv link flags). ${RETURN}` };
    if (EXPANDS.test(stripInertHeredocs(cmd))) {
      return { deny: 'shards: a subagent write must name literal paths (no $, braces, globs or ~), so the target checked is the target written.' };
    }
    if (!inScope(role, root, w.paths)) return { deny: `shards: ${scopeMsg(role)} ${RETURN}` };
    return { allow: `shards: ${role} subagent write inside its scope` };
  }
  return { allow: 'shards: tests or scripts from an approved subagent' };
}

module.exports = { subagentPolicy, shardsSubagent, roleOf, readOnlyPipeline, outward, LINK_FLAG_RE, stripInertHeredocs };
