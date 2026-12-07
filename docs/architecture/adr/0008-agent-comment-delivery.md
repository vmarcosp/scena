# 0008. Durable delivery for comments sent to an agent

Accepted.

An author can post feedback while the agent is busy or offline. When the
author checks **Send to agent**, saving the comment must also save the pending
request. Retrying the same submission must return the same thread.

We store the request with the comment in the same SQLite transaction. The
review and thread IDs identify the request. The watch command waits for the
oldest pending request in one review and returns its reference. The agent
retrieves content through the existing thread lookup. A separate acknowledgment
ends delivery after the agent handles the request. With `--follow`, the watcher
keeps the command open and emits a JSON line for each request. It waits for
acknowledgment before it emits the next reference. The profile owner wakes the
pending watch on acknowledgment.

The browser needs the review's write authority to send. Watching and
acknowledging require the profile owner's authority. The review shell and
preview have no way to start agent processes. A host with a native monitor can listen for references. A local dispatcher
can also queue a turn for a selected host session or run a new turn for a
reply. This makes delivery independent of whether a terminal's output can
resume the author's conversation.

A Deliberate Standard review compared a durable request, a persisted cursor, and
a live subscription. A live subscription would drop requests while the agent
was away. A cursor would need its own durable record and a rule for advancing it
after failures. Explicit acknowledgment keeps the retry tied to the comment
the agent processed. It also permits redelivery if the watch exits before the
agent sees its output.

Use one agent per review. Concurrent watchers can see the same reference before
acknowledgment. Scena uses the same authorization, lookup, and reply commands
for each agent host.

## Dispatch

A terminal process can receive a reference while its parent conversation is
idle. Its output alone does not trigger an agent turn. Deliberate Standard
compared watching output, integrating each host's session API, and running a
local command for each request.

We support native delivery where the host owns the session and a local
dispatcher for unattended work. The dispatcher takes an exclusive lock for
one profile and review. Session delivery waits for the agent's explicit
acknowledgment. Fresh turns return reply text, and Scena saves the reply
and acknowledgment in one transaction. Failure leaves the head request
pending. An owner can stop the dispatcher and recover any request with the
existing watch command.
