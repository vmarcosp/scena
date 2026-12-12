const route = document.querySelector(".route");
const hops = Array.from(route.querySelectorAll(".hops button"));
const choices = Array.from(route.querySelectorAll(".cache button"));
const explanation = route.querySelector(".routeFoot p");
let hit = true;

function showRoute(selected = -1) {
  route.classList.toggle("hit", hit);
  hops.forEach((button, index) =>
    button.setAttribute("aria-pressed", String(index === selected)),
  );
  choices.forEach((button, index) =>
    button.setAttribute("aria-pressed", String(index === Number(hit))),
  );
  const descriptions = [
    "The browser asks for the page. The request goes to the nearest edge.",
    hit
      ? "The edge already has a fresh copy. It sends that copy straight back."
      : "The edge has no fresh copy, so it asks the origin for the page.",
    hit
      ? "The origin stays idle. The edge handled this request."
      : "The origin returns the page. The edge keeps a copy for the next request.",
  ];
  explanation.textContent = descriptions[selected < 0 ? 1 : selected];
}

choices.forEach((button, index) =>
  button.addEventListener("click", () => {
    hit = index === 1;
    showRoute();
  }),
);
hops.forEach((button, index) =>
  button.addEventListener("click", () => showRoute(index)),
);
showRoute();
