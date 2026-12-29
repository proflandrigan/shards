---
name: stakeholder-report-style
description: Shared style for reports, specs and decision documents written for people outside the team — tone, structure, evidence labels, and PDF / HTML / Markdown rendering
type: reference
---

# Stakeholder Report Style

This protocol applies when any agent writes a report, spec or decision document for readers outside the team. The style is fixed. The output format is the user's choice. It extends the shared communication rules, which still apply.

## 1. Ask first: kind and output

Before drafting, ask two questions in one message and wait for the answer:

- **Kind**: report (findings, what we learned) or spec (proposal, plan, tasks).
- **Output**: PDF, HTML or Markdown.

If the user already said, do not ask again. In a project whose Outcome is `Spec`, the kind is spec: ask only for the output. The style rules hold for all three outputs; only rendering changes (see section 5).

**Where it goes.** Write the document in the project's output directory (`shards/<project_name>/` unless your agent sets another), named for what it is: for example `stakeholder-report.md`, or `stakeholder-spec.html` and its `stakeholder-spec.pdf`. Never overwrite a working draft such as `report.md`. Give the user the path.

## 2. Tone

- **Lead with the answer.** Open with a short version of at most one page: what we propose or found, what it costs, what we need from the reader.
- **Explain with an example first.** Open the problem with a real case before any abstraction.
- **Plain words.** Define each technical term in one clause on first use. Put a glossary in an appendix. No unexplained internal shorthand.
- **Show how sure we are.** Label every number we claim (see section 4).
- **Say where we stand.** Say what was tried, what reviewers pushed back on and what changed. No cleaned-up story.

### Before and after

> **Jargon:** The retriever's recall@10 regressed post-reindex due to embedding drift; we propose a hybrid BM25 re-rank with a cross-encoder.

> **Plain:** After we rebuilt the search index, the right text appeared in the top ten results less often: 71% of the time, down from 84% (**verified**, search logs for March). We propose adding a keyword match step before the final ranking, because ...

## 3. Structure

1. Title block: kicker, title, one-line subtitle, metadata strip (date, author, status, reviewers).
2. Short version (at most one page).
3. Contents with section numbers (and page numbers in PDF).
4. Problem, explained through an example.
5. What has been tried, and why it fell short.
6. The idea in plain terms, with a small flow diagram.
7. How it works, with worked examples in boxes.
8. Data and evidence, with labels.
9. Staged plan, with a pass/fail bar written before any results come in.
10. Proposed tasks: IDs with a letter prefix per stage or workstream (S1..., B1...), and one line above the table that says what each prefix stands for and that a shard is a specialist agent; each task with what, why, size, the task IDs it depends on (or "none"), the shard that would do it, and a "done when" condition someone can check; deferred work in its own list.
11. What reviewers changed.
12. Decisions needed from stakeholders, risks, and out of scope.
13. Appendices: rejected alternatives and why; glossary and sources.

The templates number parts 4-12 as sections 1-9 and part 13 as Appendices A and B; the title block, short version and contents carry no number.

A **report** may fold parts 9-10 (template sections 6-7) into "Recommendations and next steps"; a **spec** keeps all parts. Drop a part only when it would be empty, and say so in one line rather than leave it out silently. When you fold or drop a section, renumber the sections after it and update the contents and every cross-reference, including the template's own.

**From spec to epic.** Syn can turn the staged plan, tasks and decisions into an epic, so keep task IDs stable, give each task one shard and one reviewable result, and put anything undecided under "Decisions needed", not inside a task. When you deliver a spec, offer this as the next step: "Syn, turn this spec into an epic."

Cross-reference **section numbers, never page numbers**. Page numbers drift when layout changes.

## 4. Evidence labels (required)

Every number we claim in a stakeholder document carries one label:

- **verified**: we queried or measured it; name the source.
- **reported**: a published source we opened says it; cite the source. We did not check it ourselves.
- **estimate**: we reasoned it out; give the basis.
- **illustrative**: made up to explain; never to be read as data.

A table may label a whole column or the table caption instead of each cell. An unlabelled claimed number is a defect the reviewer flags.

A number we choose rather than claim (a pass/fail bar, a budget, a deadline, a target) is not evidence and takes none of the four labels; say in words that it is a target or limit we set, as the staged plan's column heading does.

## 5. Rendering by output

| Output | How |
|--------|-----|
| PDF | {{template stakeholder-report.html}}. Print it with headless Chrome (section 6), run the QA checklist. |
| HTML | Deliver the same filled HTML file; its `@media screen` rules give a centred single column in a browser. Page numbers mean nothing there, so remove them (and the dotted leaders) from the contents. |
| Markdown | {{template stakeholder-report.md}}. Keep the same sections and numbering. Boxes become blockquotes headed **Example** or **Key point**; tags become bold inline labels like **verified**; the flow diagram becomes a numbered list or a fenced text diagram. |

### Layout rules (PDF and HTML)

- Page 6.6 x 8.8 in (3:4); fits e-ink and laptops.
- Black and white only. No colour or grey shading carries meaning.
- Emphasis comes from borders: solid box `.box` for key points, heavier left rule `.box.key` for the main takeaway, dashed box `.ex` for EXAMPLE blocks, inverted tag `.tag.inv` for the verified label, outlined `.tag` for reported, estimate and illustrative.
- Fonts: serif body (Charter or Georgia, 11pt, line height about 1.4); Helvetica for headings, table headers and labels.
- Tables use black rules only and rows never split across pages. Right-align numbers: give every numeric column `class="num"` (the template marks Value and Size); drop it from a column you fill with words.
- Force page breaks only before major sections (`section.pb`): the template breaks before the contents, section 1 and Appendix A. Short sections run on; never give a one-paragraph section its own page.
- Boxes, examples and `.flow` diagrams use `break-inside: avoid`.
- PDF only: page numbers in the footer and a bookmark outline. HTML has neither.

## 6. Render and check (PDF)

```bash
cd <output directory>   # where the document was written (section 1)
chrome --headless=new --no-pdf-header-footer --generate-pdf-document-outline \
  --print-to-pdf=stakeholder-report.pdf "file://$PWD/stakeholder-report.html"
```

The binary may be `google-chrome`, `chromium` or `chrome`. Footer page numbers come from the template's `@page` margin box, which needs Chrome 131 or later; on an older build the PDF has no page numbers, so say so and drop them and the dotted leaders from the contents, keeping the section links. If no Chrome is available, deliver the HTML with the contents page numbers and dotted leaders removed, as for HTML output, and tell the user how to print it.

The contents page numbers are filled by hand: print once, read each section's page from the PDF, fill the `{{PAGE}}` slots and print again. Read the pages with a PDF text tool such as `pdftotext -layout` if one is installed.

Run each check you can. For the black-and-white check without a viewer, confirm that nothing you added (images, charts, links, inline styles) uses colour. Report any item you could not check as unchecked; never tick it unseen.

### QA checklist

- [ ] No stray near-empty pages.
- [ ] Contents page numbers match the PDF.
- [ ] No heading sits alone at the bottom of a page.
- [ ] Black-and-white check: view in greyscale; nothing is lost.
- [ ] Every claimed number carries an evidence label (targets and bars excepted, section 4).
- [ ] Cross-references use section numbers.

For HTML output, run the last three. For Markdown, run the last two.
