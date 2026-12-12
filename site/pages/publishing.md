# Publish to a hosted instance

Publish portable HTML to a Scena server when reviewers need access while your machine is offline. The hosted instance keeps the published revisions and threads. Keep the editable source in your workspace.

## Publish a new review

These commands target a [trusted-network instance](/docs/self-hosting/). If your server requires sign-in, follow [Sign in and publish](/docs/authentication/#sign-in-and-publish) to choose an organization.

Set the app URL in your shell or pass `--remote` on an individual command.

```sh
export SCENA_REMOTE=https://scena.example.lan
scena publish ./proposal.html --title "Rollout proposal"
```

Replace the example hostname with your instance URL. Save the printed review ID and open the printed review URL. People who can reach the instance can find the review in its catalog. See [authentication](/docs/authentication/) for the current access model.

## Publish another revision

Edit the original file, set `review_id` to the saved ID, and publish to that review.

```sh
scena publish ./proposal.html --review "$review_id"
```

The URL and threads stay with the same review. Open browser tabs refresh when the server signals the new revision. Publishing an HTML file creates or updates a hosted review independently of any local threads on that file.

## List and export

```sh
scena list
scena export "$review_id" -o ./exported.html
```

The export contains the current portable HTML. The hosted instance retains the conversation. Set `thread_ref` to a browser reference, then run `scena threads show "$thread_ref" --json` with the same remote URL to read the feedback.
