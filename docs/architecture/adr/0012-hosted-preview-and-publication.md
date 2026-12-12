# ADR 0012 — Hosted preview and public revisions

**Status** Accepted for authenticated hosting.

## Context

An artifact contains executable HTML. A review may be confidential while one
approved revision is intended for anonymous readers. Editors keep working
after that revision is published.

## Decision

Keep the app and preview on separate HTTPS origins. Issue a short-lived,
single-use preview ticket for an exact revision. At redemption, check the
current session or publication before rendering the sandboxed preview. Track
revocation for protected streams and preview requests. Leave app credentials
on the app origin.

Use a separate identity and link for a public publication. It pins a
revision and exposes that revision with the approved title. Manage access
authorizes publication and withdrawal. Internal conversations, identities,
counts, and revision history use the authenticated surface.

## Consequences

Editors can publish internal changes without changing the public bytes.
Withdrawal stops future delivery. Browsers can retain content they already
received. Operating the two origins requires explicit routing and cache and
log rules for preview tickets. [Isolated preview](0003-isolated-preview.md) ·
[Hosted security RFC](../rfc/0002-hosted-security.md).
