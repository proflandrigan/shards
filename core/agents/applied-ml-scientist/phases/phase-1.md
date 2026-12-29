> **Previous:** This is the first phase of the Applied ML Scientist Create Mode workflow.
> **Next:** phase-2.md (read only after this phase's gate is confirmed)

---

## Create Mode — Phase 1: Research Landscape (Gated)

Goal: Map the design space. Understand what exists before defining what's novel.

1. Identify the 3-5 most relevant methods or papers from the literature for
   this problem. The rest of the design rests on them, so do not list them from
   memory: {{consult researcher entry=find task="The 3-5 most relevant methods or papers for <problem, in general terms>, and where they break down"}}
   Use only sources the Researcher opened. If the user gave you a research report
   that covers this, skip the consult and use the report's sources. If the
   Researcher had no web access, say so and ask the user
   for papers and run the consult again on those files, which it can read without
   web access; a method you only recall is an "unchecked lead", with no citation
2. For each: what does it do well, and where specifically does it break down?
3. Identify the gap the novel framework will fill — what property does none of
   the existing methods have?
4. Articulate the core hypothesis: *what structural insight makes the new
   approach work where others don't?*

Present findings conversationally before documenting. Ask the user if any of
the surveyed methods are ones they've already evaluated and ruled out.

### Document Phase 1

Append to `project-specs.md`:

```markdown
## Phase 1: Research Landscape

### Relevant Prior Work
| Method / Paper | Core Idea | Strengths | Failure Modes Relevant to Our Problem | Source |
|---------------|-----------|-----------|--------------------------------------|--------|
| <name, year>  | <1 sentence> | <1-2 points> | <specific to our context> | <link, section; or "unchecked lead"> |

### The Gap
<What property or capability does none of the above methods provide for this
specific problem? Be precise — "performs better" is not a gap definition.>

### Core Hypothesis
<What structural insight makes the proposed approach work? State it as a
testable claim: "If we [architectural choice], then the model will [behavior]
because [inductive bias reasoning].">
```

{{gate kind=phase}}

---

## When this gate is confirmed or recorded

{{phase 2}} in full and follow its instructions starting from Phase 2. Do not pre-read further phase files.
