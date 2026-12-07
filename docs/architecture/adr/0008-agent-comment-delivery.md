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
preview have no way to start agent processes. The agent host runs the watch
command and decides how to resume its session when the command completes.

A Deliberate Standard review compared a durable request, a persisted cursor, and
a live subscription. A live subscription would drop requests while the agent
was away. A cursor would need its own durable record and a rule for advancing it
after failures. Explicit acknowledgment keeps the retry tied to the comment
the agent processed. It also permits redelivery if the watch exits before the
agent sees its output.

Use one agent per review. Concurrent watchers can see the same reference before
acknowledgment. Scena uses the same authorization, lookup, and reply commands
for each agent host.
