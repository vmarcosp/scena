# ADR 0005 — One authority per review

**Status** Accepted

## Context

The local review loop needs to work without a hosted service. Some authors will share a temporary link. A team may want the review to stay online when the author is away.

## Decision

Start with a local instance. The author capability and the verified owner CLI authorize comment and reply writes. The server assigns Author or Agent attribution based on that channel. A same-origin browser reader on loopback can resolve or reopen a thread in a review they can read. A direct Tailscale listener serves one review. Its private author link carries the existing review capability and the listener requires it for every write. For peer review, forward a guest listener through a tunnel. Scope the invite to one review and keep the owner interface private. The author’s machine stays responsible for the state while that review is shared.

In team mode, the author explicitly publishes an immutable revision to the team instance. That instance owns the published revisions and shared threads. The editable artifact stays with the author. Start with one server, SQLite, and a persistent file volume.

## Consequences

The same preview and thread operations carry across modes. Access control, a transport that works through proxies, and invite revocation are required before peer sharing. Team hosting adds publication, role checks, export, and backup and restore. The transition from a local review to a team review needs an explicit policy for existing threads.
