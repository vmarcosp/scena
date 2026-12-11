# ADR 0007 — Neutral Inbox review interface

**Status** Accepted. Supersedes [ADR 0006](0006-linen-review-interface.md). [ADR 0009](0009-margin-review-interface.md) replaces the desktop layout and palette.

## Context

The Linen release put review modes and target refinement in the toolbar. During review, the artifact competed with the colored shell, the extra Inspect actions were hard to understand, and the thread panel was hard to scan. We compared toolbar and thread prototypes before choosing the next design.

## Decision

Preserve the artifact’s appearance and give review controls their own dark shell. Use a collapsible toolbar with one Inspect toggle. Clicking an element in Inspect opens its comment draft. Pair a searchable Inbox with numbered pins on the artifact and keep replies at the bottom of the conversation.

Amber builds on the Graphite layout with warm black surfaces, Instrument Sans, and amber selection and focus states. The desktop drawer opens above the anchored toolbar. The phone drawer opens at 80% height over a dim, blurred backdrop and can expand to the full viewport. Revealing a target closes the drawer and leaves a way back to its thread.

## Consequences

The [design system](../../../DESIGN.md), [review behavior](../../product/review-ui.md), and [Neutral Inbox prototype](../../design/neutral-inbox/readme.md) document the current interface and the original layout decision. Local replies use the same review authority as comments. Preview isolation and review authority follow [ADR 0003](0003-isolated-preview.md) and [ADR 0005](0005-deployment-modes.md).
