const slider = document.querySelector(".level input");
const water = document.querySelector(".water");
const level = document.querySelector("output");

function showLevel() {
  const value = slider.valueAsNumber;
  water.style.transform = `scaleX(${0.64 + value * 0.008})`;
  level.textContent = `${(value * 0.04).toFixed(1)} m`;
}

slider.addEventListener("input", showLevel);
showLevel();
