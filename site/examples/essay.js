const passage = document.querySelector(".essay mark");
const choices = Array.from(document.querySelectorAll(".revision button"));
const revisedText = passage.textContent;

function showVersion(revised) {
  passage.textContent = revised ? revisedText : passage.dataset.original;
  passage.dataset.revised = String(revised);
  choices.forEach((button, index) =>
    button.setAttribute("aria-pressed", String(index === Number(revised))),
  );
}

choices.forEach((button, index) =>
  button.addEventListener("click", () => showVersion(index === 1)),
);
showVersion(true);
