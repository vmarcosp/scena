# ADR 0010 — OIDC identity and Scena credentials

**Status** Accepted for authenticated hosting.

## Context

Operators already have Google Workspace or another identity provider. Teams
that need local accounts can run an issuer they control. Scena needs a stable
user ID for reviews, rights, and CLI actions across providers.

## Decision

Use one OIDC client implementation. Configure Google as a preset and
support compatible issuers through the same interface. The issuer handles
passwords, account recovery, and MFA. Scena maps issuer and subject to an
internal user and owns sessions, access grants, and organization membership.
A verified email can identify an invitation. It does not identify an account
across issuers.

Use separate browser, CLI, and automation credentials issued by Scena. A
browser session stays on the app origin. The CLI obtains a revocable
credential through an external browser. Automation receives a scoped
credential with a defined lifetime. Bind the first administrator through
local bootstrap.

## Consequences

An operator can run the first internal pilot with a generic issuer and local
accounts. Google configuration changes the provider and consent flow while
the Scena session flow stays the same. Provider removal, explicit account
linking and restore need defined credential handling.
[Hosted security RFC](../rfc/0002-hosted-security.md).
