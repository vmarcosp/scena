# Scena brandbook

[Open the brandbook](brandbook.html) · [Download artwork](#artwork) · [Review interface](../product/review-ui.md)

Scena is a local-first tool for making and reviewing portable artifacts with coding agents. A technical proposal can contain a diagram you step through. A review lets people discuss the exact step they see and follow changes in the same place. See the [product vision](../product/vision.md) for the full workflow.

Use **Scena** in prose and **`scena`** in commands and code. The approved wordmark uses lowercase lettering drawn from Recoleta Bold.

## Approved mark

![Scena signature in espresso on a transparent background](assets/scena-lockup-light.png)

[The approved reference](assets/scena-reference.svg) preserves the selected **Curvas suaves** artwork on its original cream artboard. Use the exported signature for new placements. The symbol uses two opposing ribbons. The central folds fade into the background, and the rounded ends and cutouts follow the curves of the lettering.

| Variant | Use |
| --- | --- |
| Light | Espresso signature on Cream. Use this pair for the default brand presentation. |
| Dark | Cream signature on Roast. Use the dark SVG to keep the fade visible against a dark surface. |
| Symbol | Use the ribbon alone for avatars, icons, and compact placements where the product name appears nearby. |
| One ink | Use the solid symbol or signature for one-color output and very small icons. |

The signature has outlined lettering and fixed spacing. Use the artwork directly, with uniform scaling. Place it on a solid color field when the surrounding image or pattern would obscure the folds.

## Color

| Color | Hex | RGB | Role |
| --- | --- | --- | --- |
| Espresso | `#593628` | 89, 54, 40 | Light signature and brand text |
| Cream | `#F7EFE2` | 247, 239, 226 | Light background and dark signature |
| Roast | `#211711` | 33, 23, 17 | Dark background |

Espresso on Cream has a contrast ratio of **9.28:1**. Cream on Roast has a ratio of **15.39:1**. Those ratios describe the solid foreground and background. The translucent folds are decorative and intentionally blend into the surface.

Use the intended SVG for each background. The gradient uses the same color as the solid mark, with opacity stops of 84%, 47%, and 4.5%. The middle stop sits at 53% of the gradient. Use the one-ink artwork for output that cannot reproduce the fade reliably. The digital master uses RGB. Ask the printer for a proof when matching the colors on paper or another physical surface.

The [Margin review interface](../product/review-ui.md) uses tones derived from Cream, Espresso, and Roast. Blue marks Inspect targets over the artifact. Each artifact keeps its own palette.

## Space and size

Let **H** be the rendered height of the symbol. Reserve **H/4** around the signature or symbol on all sides. Measure from the outside edges of the artwork. The transparent signature and symbol files use a tight artboard. Add clear space in your layout. The avatar files already include the surrounding field.

| Artwork | Starting minimum |
| --- | --- |
| Horizontal signature | 160 CSS px wide on screen. Start at 35 mm wide in print and check a proof at size. |
| Gradient symbol | 24 CSS px wide on screen. |
| One-ink symbol | 16 CSS px wide on screen. |

Use the symbol when the available width would squeeze the signature below 160 px. Give the mark additional room when a heading, rule, or neighboring logo crowds it. Align the lockup by the SVG frame and keep the symbol to the left of the name.

## Typography

| Role | Face | Example settings |
| --- | --- | --- |
| Wordmark | Recoleta Bold, outlined | Use the supplied artwork. |
| Brand display headings | Instrument Sans Semibold | 48/52 px on a large cover. 32/36 px on a compact cover. |
| Review interface headings | Fraunces Semibold | 34 px in the desktop Inbox. |
| Body copy | Instrument Sans Regular | 16/24 px. |
| Labels and actions | Instrument Sans Medium or Semibold | 14/20 px. Keep the label close to its control or specimen. |

Recoleta is reserved for the wordmark. The review interface uses Fraunces for headings and Instrument Sans for conversation text, labels, and controls. This brandbook uses the project’s bundled Instrument Sans.

## Voice and terminology

Describe what a person can do with an artifact. Start with a familiar object, such as a proposal, a prototype, or a dashboard. Use short verbs for actions. Keep product descriptions specific to the workflow.

| Term | Meaning | Example |
| --- | --- | --- |
| Artifact | The document or interactive work under review. | Open the migration proposal. |
| Review | The place where people see the artifact and discuss it. | Share the review with your team. |
| Thread | A comment and its replies, tied to a part of the artifact. | Reply to the thread on the cutover step. |
| Browse and Inspect | The named review modes. Browse uses the artifact. Inspect lets people select a review target. | Use Inspect to comment on the diagram. |

For a short product description, use “Scena is a local-first tool for making and reviewing portable artifacts with coding agents.” For longer copy, show a concrete review, including what the person opens and the change they want to make.

## Applications

- **Docs and project covers.** Place the horizontal signature on Cream or Roast. Leave clear space between the artwork and the title.
- **Avatars.** Use the square field with the symbol centered. The exported fields leave room for a circular crop.
- **Tabs and compact icons.** Start with the solid symbol at 16 px. Use the gradient symbol where the folds have room to read.
- **Color-limited output.** Use the one-ink signature or symbol on a surface that gives the solid artwork clear contrast.
- **Photos and patterns.** Place the signature inside a solid Cream or Roast field, with the clear space measured inside that field.

Keep the supplied proportions, rotation, lettering, and fold geometry. Use the marked color pairs for full-color signatures. Keep other graphic effects outside the logo.

## Artwork

The SVG signatures, symbols, and one-ink variants have transparent backgrounds. The square avatars include the specified surface. Use SVG when the destination supports it. Use the PNG export when it needs pixels.

| Artwork | Light | Dark | One ink |
| --- | --- | --- | --- |
| Signature | [SVG](assets/scena-lockup-light.svg) · [PNG](assets/scena-lockup-light.png) | [SVG](assets/scena-lockup-dark.svg) · [PNG](assets/scena-lockup-dark.png) | [SVG](assets/scena-lockup-mono.svg) |
| Symbol | [SVG](assets/scena-symbol-light.svg) | [SVG](assets/scena-symbol-dark.svg) | [SVG](assets/scena-symbol-mono.svg) |
| Avatar | [SVG](assets/scena-avatar-light.svg) · [PNG](assets/scena-avatar-light.png) | [SVG](assets/scena-avatar-dark.svg) · [PNG](assets/scena-avatar-dark.png) | |
| Approved review artwork | [SVG on Cream](assets/scena-reference.svg) | | |

Open [the standalone brandbook](brandbook.html) to switch themes, check the mark at different sizes, and download the embedded artwork. The file works on its own. To review changes in Scena, run `scena open docs/brand/brandbook.html` from the repository root.
