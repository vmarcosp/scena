const laptop = document.querySelector("#laptop");
const server = document.querySelector("#server");
const experiment = document.querySelector("#experiment");
const resultTitle = experiment.querySelector("h3");
const resultText = experiment.querySelector(".result p");
const initial = [resultTitle.textContent, resultText.textContent];
const on = (control) => control.getAttribute("aria-pressed") === "true";
for (const control of [laptop, server]) {
  control.addEventListener("click", () => {
    control.setAttribute("aria-pressed", String(!on(control)));
    control.textContent = on(control) ? "On" : "Off";
    experiment.classList.toggle("closed", !on(laptop));
    experiment.classList.toggle("down", !on(server));
    document.querySelector("#access").textContent = on(server)
      ? "Can review"
      : "Offline";
    const [title, detail] = !on(server)
      ? [
          "The link needs the server.",
          "Your teammate can’t open the review or post comments. Start Scena again with the same volume to bring back the review and its discussion.",
        ]
      : !on(laptop)
        ? [
            "The review stays open.",
            "Your teammate can still read and comment. When you return, publish your edits to the same review ID to keep the link and conversation.",
          ]
        : initial;
    resultTitle.textContent = title;
    resultText.textContent = detail;
  });
}
const recipeTitle = document.querySelector("#recipe h3");
const recipeText = document.querySelector("#recipe p");
const guide = document.querySelector("#guide");
const recipes = [
  [recipeTitle.textContent, recipeText.textContent, "compose"],
  [
    "A Docker host with Portainer",
    "Choose Docker Standalone. Connect the stack to your proxy network and keep the data directory on that host. Import the generated files in Portainer.",
    "portainer",
  ],
  [
    "One Fly Machine and a volume",
    "Choose a region for both. The wizard writes two configuration files. Prepare the volume first, then deploy the app and connect both names.",
    "fly",
  ],
];
const choices = document.querySelectorAll(".choices button");
choices.forEach((choice, index) => {
  choice.addEventListener("click", () => {
    choices.forEach((item) =>
      item.setAttribute("aria-pressed", String(item === choice)),
    );
    const [title, description, target] = recipes[index];
    recipeTitle.textContent = title;
    recipeText.textContent = description;
    if (guide) {
      guide.href = "/docs/" + (target === "compose" ? "deploy" : target) + "/";
      guide.textContent = "Set up " + choice.textContent + " →";
    }
    document.querySelector("#recipe code").textContent =
      "scena hosted setup --target " + target;
  });
});
