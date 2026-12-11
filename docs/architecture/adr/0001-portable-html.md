# ADR 0001 — Portable HTML and editable starters

**Status** Accepted

## Context

Authors need to keep, copy, and run an artifact outside Scena. The artifact range includes documents, clickable explanations, mockups, and small interactive tools. Standalone HTML and Astro output both worked in the same review preview. The Astro default build used a separate stylesheet, so the page lost its styling when copied alone. Inlining the stylesheet and script made the copy portable.

## Decision

The first release accepts one self-contained `index.html` with inline CSS and optional JavaScript. The skill ships a document starter and an interactive starter as copyable examples. The agent can rewrite either, build a freeform page, or open existing HTML. Authors who use a build tool can hand Scena the same portable output. The Scena toolchain builds the review app. Artifact authoring itself uses ordinary web files.

## Consequences

The first file can open offline and travel with a repo. Visual and runtime libraries chosen by the author need to fit the supported output profile. A multi-file bundle can extend the input later with explicit asset rules. The Astro experiment demonstrated one route to portable output and the extra build and asset decisions it brings. [Starter and skill design](../../product/artifact-authoring.md)
