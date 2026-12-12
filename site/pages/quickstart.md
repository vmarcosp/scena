# Quickstart

Try a sample review and ask your agent to revise it. [Compare setup options by audience and network](/docs/start/).

## Open a review

[Install Scena and its skill](/docs/install/) and restart your agent. Ask it
to open a sample Scena review, or give it a path to your own HTML file. Tell
it if someone else needs to open the review.

To choose in a terminal, run the wizard. It opens the built-in sample unless
you pass an HTML path.

```sh
scena start
```

| Where should the review open? | What keeps it available? | Who can use it? |
| --- | --- | --- |
| This computer | Your computer and Scena | You |
| LAN or VPN link | Your computer and Scena | Devices that can reach the link. Only use author links on your own devices. |
| [Temporary guest](/docs/sharing/) | Your computer and a Quick Tunnel | An invited guest until the invite expires or you revoke it. Ask your agent or use `scena share`. |
| [Private-IP server](/docs/self-hosting/) | The Scena server and its volume | Anyone who can connect has full access. |
| [Authenticated server](/docs/deploy/) | The Scena server and its volume | Users who sign in and have access. The proxy can run on a private or public network. |

Choose **New server** to set up hosting or **Existing server** to use an app
URL you already have. If you configure sign-in on a new server, finish the
administrator bootstrap and then run `scena start --remote APP_URL`.

For a link to one review, choose **Tailscale** or **Private LAN or VPN**.
Keep author links private. To host a catalog, Compose can start the server.
Portainer and Fly.io generate files for you to deploy on those platforms.

## Leave a comment

For a local review, open the private launcher on the author's computer.
A read-only link does not allow comments. Guests need a named invitation.
On a server with sign-in, ask for comment access if needed.

1. Expand the bottom toolbar if needed.
2. Choose **Comment**, select a heading or control, then write a comment and choose **Post comment**.
3. Open the thread menu and choose **Copy reference**.

## Revise the file

Give your agent the reference and tell it what to change. If you installed the Scena skill during this session, restart the agent first.

> Read Scena thread `<review-id>/<thread-id>`. Shorten the selected heading, then verify the change in the open review.

For a local review, Scena refreshes the preview when the agent saves a valid
revision. For a hosted review, publish the updated HTML to the same review ID
to keep the URL and conversation.

```sh
scena publish ./proposal.html --remote "$APP_URL" --review "$REVIEW_ID"
```

Open **Threads** to check the original feedback, then resolve the thread if the change addresses it. See [review controls](/docs/review/) and [agent setup](/docs/agents/).
