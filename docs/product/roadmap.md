# Scena roadmap

Scena started with the local review loop. An author opens an interactive HTML
file, comments on an element or passage, then gives the thread reference to
their agent. The browser updates when the agent edits the file.

## Available workflows

| Workflow | Status | Guide |
| --- | --- | --- |
| Local review | Shipped in v0.1.0. Local threads persist across restarts. | [Local review](../misc/howto-local-review.md) |
| Share one review | Invite a guest while your local Scena process runs. Revoke the invite when the review ends. | [Sharing](https://scena-site.marcosoliveira.workers.dev/docs/sharing/) |
| Publish on a private network | Use a team instance with SQLite and a dedicated preview origin. The review stays online when the author leaves. | [Trusted-network hosting](../misc/howto-hosted-review.md) |
| Authenticated team hosting | Available from the source checkout. v0.3.0 supports trusted-network hosting. | [Authenticated hosting](../misc/howto-authenticated-hosting.md) |

## Open work

An author should be able to transfer a local review with its threads and the
revisions they reference. The team instance takes ownership after the local
instance verifies receipt. The author keeps the editable HTML and can publish
new revisions to the same review.

The [backlog](../../BACKLOG.md) tracks organization dashboards and reply
notifications. More starters, multi-file artifacts, optional MCP tools, and
managed hosting are later candidates.

[Product vision](vision.md)
