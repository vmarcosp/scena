# ADR 0009: Margin review interface

Status: Accepted

A reviewer on desktop needs to keep both the artifact and its discussion in view. The [Margin prototype](../../design/review-directions.html) places the conversation beside the artifact and keeps the existing bottom toolbar. This updates the visual design and desktop layout from [ADR 0007](0007-neutral-inbox-review-interface.md).

Apply the [Margin design tokens](../../../DESIGN.md) to the review and hosted catalog. Use Fraunces for headings, Instrument Sans for text and controls, and the approved Scena logo in the brand bar. Use blue for the Inspect overlay over any artifact palette.

Keep one sandboxed iframe when the panel or light and dark theme changes. The frame keeps its own color-scheme preference. Measure selections and pins in preview-local coordinates. Let the artifact handle the resize when the side panel opens.

On narrow and short touch layouts, keep the modal drawer so the artifact can use the full viewport width. The Inbox, thread routes, and review permissions stay shared across layouts and themes. Reviewers can choose a theme per browser origin.
