# Self-hosting prototypes

These references capture the operator and reviewer flows approved for
[authenticated self-hosting](../self-hosting-design.md). Open the two HTML
files directly in a browser. They preserve the original Brazilian Portuguese
review artifacts.

| Reference | What to use |
| --- | --- |
| [Operator walkthrough](operator-walkthrough.html) | Installation, Google and generic OIDC setup, CLI sign-in, backup, and troubleshooting. |
| [CLI workbench](cli-workbench.html) | Terminal interactions and example output. The native prototype owns the review UI. |
| Native review | Login, request, approval, review, and access management on the Margin interface. See [mobile](screens/add-people-mobile.png) and [desktop](screens/add-people-desktop.png) screenshots. |

The examples show the proposed experience. Use the [hosted review guide](../../misc/howto-hosted-review.md)
for the released CLI and server. The RFC owns behavior when a prototype
example differs.

## Run the native review

Use the Node and npm versions supported by the pinned web checkout.
With a normal Git clone, run from the repository root:

```sh
bash docs/product/self-hosting-prototypes/run-native-review.sh serve
```

Open `http://127.0.0.1:4180/reviews/release-readiness` in a fresh browser
context. The **Continue with Google** button signs in as the fixture requester.
Choose **Request access**, then **Send request**. In a second tab in the same
context, append `?as=owner` to the review URL.
Use **Preview options**, **Manage access**, then **Requests** to approve Ana.
The original tab opens the review. In **People**, open Ana's access actions and
remove her access. The original tab returns to its access screen.

To inspect a particular fixture directly, use `?as=viewer`, `?as=editor`,
or `?as=signed-out`. A fresh context resets grants and requests. Fixture
shortcuts and browser storage are part of the prototype. Production uses the
server session and the role contract. **Add people** uses the Inbox drawer
on mobile. Search by name or email and select rows across searches.

The script applies the prototype changes to the recorded Scena revision. It
uses the pinned dependency lock and writes the working copy under `.qa`.
Use the current `web/` components when implementing the flow. Use `check`
in place of `serve` to typecheck and build the reference without a server.
