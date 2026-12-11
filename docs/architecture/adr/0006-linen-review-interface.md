# ADR 0006 — Linen review interface

**Status** Superseded by [ADR 0007](0007-neutral-inbox-review-interface.md).

## Context

The interface needs to work around both a quiet document and an artifact with its own strong visual style. The mockup compared three palettes and a floating toolbar on desktop and phone. Marcos chose Linen.

## Decision

Use Linen for the Scena shell. The light frame is `#EEECE4`, primary text is `#292B24`, and the action color is `#2C624A`. Keep the corresponding dark tokens alongside the light set. Place Browse, Inspect, and Threads in a short floating toolbar. Show threads in a compact side panel on desktop and reserve space below the artifact when the mobile panel opens. Keep the artifact’s colors intact.

## Consequences

Tokens and chrome belong to the review interface. The starters still take their cues from the artifact’s subject. Test the shell against light and dark content, including outline contrast, visible focus, and touch controls. The brand can come after we validate the interaction. [Current review interface](../../product/review-ui.md)
