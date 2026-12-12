# Quickstart

Open an interactive HTML artifact, leave a comment, and ask your coding agent to revise it. This review runs on your machine.

## Open the example

After [installing Scena](/docs/install/), run these commands from the directory where you want the example file.

```sh
curl -fsSLO https://raw.githubusercontent.com/vmarcosp/scena/main/docs/examples/the-river-returns.html
scena open ./the-river-returns.html
```

Scena opens the review in your browser and prints its review ID. You can also pass an HTML file you already have.

## Leave a comment

1. Try a control in the artifact. If the toolbar is collapsed, expand it with the bottom chevron.
2. Choose **Comment**, select a heading or control, then write a comment and choose **Post comment**.
3. Open the thread menu and choose **Copy reference**.

## Revise the file

Give your agent the reference and tell it what to change. If you installed the Scena skill during this session, restart the agent first.

> Read Scena thread `<review-id>/<thread-id>`. Shorten the selected heading, then verify the change in the open review.

Scena refreshes the preview when the agent saves a valid revision. Open **Threads** to check the original feedback, then resolve the thread if the change addresses it. See [review controls](/docs/review/) and [agent setup](/docs/agents/).
