# Artifact authoring

The Scena skill can start from one of two complete HTML files, reuse an existing artifact, or write a freeform page. The two starters cover different jobs. A document helps someone read and decide. An interactive artifact helps someone explore, rehearse, or try something.

## What comes in a starter

Each starter is a copyable `index.html` with local CSS, real example content, and a few clearly named sections. Both start with a responsive layout, usable typography, spacing and color variables, visible focus, and optional examples of stable comment anchors.

| Starter | What it includes | What an agent might make |
| --- | --- | --- |
| **Document** | A title and short summary, a readable text column, semantic headings, lists, a table, a decision callout, and print styles. For the example, use a migration decision memo. | An RFC, brief, incident write-up, comparison, or walkthrough someone can read and print. |
| **Interactive** | A clickable diagram with a text equivalent, a couple of controls, a mock panel that reflects their state, and a short inline script. Include initial, selected, disabled, and reset states where the example needs them. Its motion respects reduced-motion preferences. | A rollout simulator, clickable mockup, architecture walkthrough, calculator, or explorable dashboard. |

The examples show the level of finish we want. The skill uses the parts that fit the request. A migration memo might keep the decision block and drop the table. A rehearsal might use the same control logic with a completely different visual direction.

## Optional visual direction

Add `--taste` when you invoke the Scena skill to apply [Paper](../../.agents/skills/scena/references/taste.md). Try `$scena --taste Draft a project brief` in Codex. Paper uses the palette and thin rules from *The River Returns*, the README example. It uses Fraunces for headings and Instrument Sans for body text. Choose the layout and controls for the artifact's content.

## What authors can change

The copy belongs to the author. The agent can rewrite the entire DOM, styles, script, layout, and content. The local release opens a self-contained HTML document with inline CSS and optional JavaScript. It can also open a hand-written file or HTML exported by the author’s tools.

An authored anchor is an optional promise about one target. Keep its ID when the element moves or its wording changes and it still means the same thing. Use a fresh ID for a different target. Retire IDs when their target goes away. Reviewers can also select ordinary elements and passages of text in Inspect mode. [Selection behavior](review-ui.md) · [Anchor resolution](../architecture/readme.md#comment-anchors)

## Portable output

We built the same migration memo and rollout simulator in standalone HTML and Astro. Both versions passed desktop and mobile Chromium checks. Both simulators worked as offline copies and accepted a comment on the health gate in the first review prototype.

Astro’s default build loaded a separate stylesheet. The simulator lost its styling when we copied the HTML alone. Inlining the CSS and script produced a portable file. The compared layouts differed and we did not measure comparable authoring effort. We ship standalone HTML starters so authors can edit and open them without a build step. Authors who use a generator can verify the export by opening a copy of the HTML offline.

## What the skill teaches

The skill’s main instructions should fit on a short read. They should help an agent make the following decisions.

1. **Find the reader’s job.** Identify the audience, the decision or action, and the facts the artifact can rely on. Use the current conversation and repo before asking for context. For a revision, identify what the author asked to change and any current comment anchors.
2. **Choose the form.** Pick a document when the reader mainly needs to understand or decide. Pick the interactive starter when manipulating something teaches or tests it. Start freeform or adapt an existing artifact when its structure already fits.
3. **Choose a visual direction from the subject.** Decide what the reader sees first, how they move through it, and where emphasis belongs. Use the author’s style and constraints when supplied. Treat the starter’s type and color variables as editable defaults.
4. **Make it work.** Use real data where available and label assumptions or fixtures. Give each control a result the reader can see. Use native controls where they fit, and include keyboard, touch, and reduced-motion behavior as needed.
5. **Check the artifact as a reader.** Open it, check phone and desktop widths, exercise the main interaction, and reopen a copy outside Scena. Use a screenshot or rendered inspection for visual review where the environment supports it. When revising from a thread, check the edited passage or element in the live review.
6. **Open and hand back the result.** Open the Scena review preview in the desktop browser by default. Check for **Ready** when browser tools are available. Give the author the local HTTP review link first. Follow it with the browser verification result, review ID, and HTML path. Include the thread or target addressed when relevant. The author decides what to do with review feedback.

## What the skill loads on demand

| Reference | When the agent reads it |
| --- | --- |
| Writing and layout | A substantial document, a dense report, or a request to change the visual direction. |
| Diagrams and charts | The reader needs to understand a relationship, a sequence, or a pattern in data. |
| Mockups and interaction | The reader needs to try a flow, change inputs, or step through an explanation. |
| Review and revisions | The author refers to a thread, asks for changes, or has an artifact with existing anchors. |

Keep the CLI commands and the authoring workflow in the main skill. Put examples, checklists by artifact type, and review edge cases in the linked references. The package ships the starter files with the skill assets.

## Evaluating changes to the skill

Compare freeform authoring, a starter alone, and a starter with the proposed guidance. Reuse the same model, prompt, source material, and tool budget. Check whether the reader can complete the main task, whether the file works offline and at phone widths, and whether the agent can act on one thread while preserving surrounding content.
