# Scena review interface

A reviewer should be able to point to what they mean. A comment keeps the target or quote with its conversation. Opening the thread takes the reviewer back to the same context when Scena can still find it.

The artifact fills the viewport. The floating toolbar holds **Comment**, **Threads**, and **Preview options**. Use the chevron to collapse it to a single button centered at the bottom. The toolbar starts open on desktop and collapsed on mobile. [Design system](../../DESIGN.md) · [Decision](../architecture/adr/0009-margin-review-interface.md)

Set an optional display name when opening a review. In **Preview options**, you can change the name or controls theme, check the revision, and reload the preview. Scena follows the system theme until you choose one. It remembers the name and theme for this browser and review origin. The artifact keeps its own appearance.

## Use the artifact and select a target

With Comment mode off, the artifact behaves like an ordinary web page. The reviewer can use its controls, step through a diagram, scroll, or copy text.

1. Click or tap **Comment** to turn it on. With a keyboard, use Tab to reach the button and Enter or Space to activate it. Scena draws a translucent blue highlight and a label on the best visible target under the pointer. The highlight moves between targets, or snaps to each one when reduced motion is on. A heading, paragraph, or diagram shape can be selected inside a larger section. A button's icon selects the button itself.
2. Click, tap, or press Enter on a focusable target to open the comment draft. The click selects the target while Comment mode is active. Scroll gestures continue to work.
3. To comment on a passage, drag across the text or use the native touch selection handles, then choose **Comment**. On touch, use **Pick text** if the handles are hard to reach. Scena keeps the quote and outlines each line it can measure.
4. Select **Comment** again or press Escape to leave Comment mode. Focus returns to **Comment**, and the artifact’s controls work normally.

In the comment field, press **Enter** or select **Post comment** to post. Press **Shift+Enter** to add a line break. Posting closes the draft. On mobile, it also collapses the toolbar.

## Follow a conversation

The toolbar’s **Threads** control shows the number of open threads. When the Inbox opens, show search, Open and Resolved filters, and excerpts that help the reviewer choose a thread. Show numbered pins for visible open threads. Skip pins covered by review chrome. The list still reaches threads below the fold or with missing targets.

Open a thread from the Inbox or a pin to scroll to its attachment. Scena outlines the target while the conversation is open and the target is visible. The thread title uses the first eight words of the selected text, up to 72 characters, with `...` when shortened. When the target has no text or label, the title uses the comment.

The conversation shows the current attachment above the messages and the original attachment if it differs. Select the attachment or choose **Show on artifact** to set the conversation aside and see more of the artifact. Choose **Back to thread** to return. Scena shows **Target removed** when the anchor is gone. Closing the drawer clears the outline and leaves visible pins.

If evidence is incomplete in the same revision, a dashed pin can mark a unique authored anchor or the exact element selected in the open preview. The marker is approximate. After a revision change, Scena requires corroborating evidence to show a pin. The thread remains available in the Inbox.

Keep the reply field below the messages and the submit button on its own row. The button stays in place while disabled. Use **Resolve** or **Reopen** in the conversation header. Anyone who can read the local review can change its thread status, and Scena offers Undo. **Copy reference** remains in the thread menu. The copied reference gives the agent access to the stored location evidence. Keep draft text when a reviewer leaves a thread and returns.

Replies stay with the conversation across reloads and artifact revisions. Posting on a resolved thread keeps it resolved. The conversation labels author messages **Author** and messages written through the owner CLI **Agent**. Older messages show **Reviewer** when their source is unknown. The CLI includes attribution and replies in the same lookup as the original comment.

On desktop, the artifact fills the viewport. The Inbox and comment draft open over its lower-right corner. The artifact keeps its size, and the rest of the page stays interactive. At 850 px wide or less, the drawer opens at 80% height over a dim, blurred backdrop. The backdrop keeps the target sharp when a conversation is open. Tap the backdrop to close the drawer. Use the grip or the expand button to open the full-height drawer. The drawer adapts to the visible viewport when the keyboard opens. Opening a conversation keeps focus on the thread so the reviewer can read it before typing. On a phone, the draft keeps focus on its heading until the reviewer taps the comment field.

## Selection coverage

| Target | Behavior |
| --- | --- |
| Visible HTML elements | Pick using a pointer, touch, or keyboard. Optional authored anchors improve reattachment. |
| Text in the preview | Keep the native range, including text across multiple nodes in the same document. |
| Inline SVG | Pick visible diagram shapes and text exposed in the preview DOM. |
| Canvas, image, video, or nested frame | Pick the containing element. |
| Hidden or unmounted content | Show the current state. Let the reviewer navigate to the target when the artifact can reveal it. |

Keep a thread attached when the revised artifact still provides enough evidence for its target. If several targets match, preserve the original label or quote and show **Needs review**. If the target disappears, show **Target removed**. Keep the draft text through revisions and ask the reviewer to pick a target in the current revision when necessary. [Selector evidence and resolution](../architecture/readme.md#comment-anchors)

## Review checks

- Pick a nested control, unmarked element, multiline passage, and SVG node without activating the artifact.
- Verify tap, scroll, native selection handles, keyboard focus, and Escape in Chromium and on iOS Safari.
- Open Inbox, pin, and target links after moving, duplicating, or removing the target. Test both palette extremes and a visually dense artifact.
- Keep drafts and their context through live reload. Check the drawer with the phone keyboard open and the desktop panel over a scrolled artifact.
- Confirm the artifact still works outside Scena.
