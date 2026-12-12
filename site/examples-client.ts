import "./shared.ts";
import { copyText } from "./clipboard.ts";
const copyButton = document.querySelector<HTMLButtonElement>("[data-copy]");
const prompt = document.querySelector<HTMLElement>("[data-prompt]");
const status = document.querySelector<HTMLElement>(".example-status");

if (copyButton && prompt && status) {
  copyButton.hidden = false;
  copyButton.addEventListener("click", async () => {
    try {
      await copyText(prompt.textContent ?? "");
      status.textContent = "Prompt copied.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(prompt);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      status.textContent =
        "Prompt selected. Use your keyboard or touch menu to copy it.";
    }
  });
}

const preview = document.querySelector<HTMLElement>(".example-preview");
const expandButton = preview?.querySelector<HTMLButtonElement>("[data-expand]");
const expandLabel = expandButton?.querySelector("span");

if (preview && expandButton && expandLabel) {
  expandButton.hidden = false;
  const inertSiblings = new Set<HTMLElement>();

  function updateLabel(expanded: boolean) {
    expandButton!.setAttribute(
      "aria-label",
      expanded ? "Exit fullscreen" : "Enter fullscreen",
    );
    expandLabel!.textContent = expanded ? "Exit fullscreen" : "Fullscreen";
  }

  function setExpanded(expanded: boolean) {
    if (expanded) {
      for (
        let ancestor: HTMLElement | null = preview!;
        ancestor && ancestor !== document.body;
        ancestor = ancestor.parentElement
      ) {
        for (const sibling of Array.from(
          ancestor.parentElement?.children ?? [],
        )) {
          if (
            sibling instanceof HTMLElement &&
            sibling !== ancestor &&
            !sibling.inert
          ) {
            sibling.inert = true;
            inertSiblings.add(sibling);
          }
        }
      }
    } else {
      for (const sibling of inertSiblings) sibling.inert = false;
      inertSiblings.clear();
    }
    preview!.classList.toggle("is-expanded", expanded);
    updateLabel(expanded);
    expandButton!.focus();
  }

  expandButton.addEventListener("click", async () => {
    if (preview.classList.contains("is-expanded")) {
      setExpanded(false);
    } else if (document.fullscreenElement === preview) {
      await document.exitFullscreen();
    } else {
      try {
        await preview.requestFullscreen();
      } catch {
        setExpanded(true);
      }
    }
  });
  document.addEventListener("fullscreenchange", () =>
    updateLabel(document.fullscreenElement === preview),
  );
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && preview.classList.contains("is-expanded"))
      setExpanded(false);
  });
}
