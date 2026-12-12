const slider = document.querySelector(".level input");
const water = document.querySelector(".water");
const flood = water.querySelector("path");
const level = document.querySelector("output");

function showLevel() {
  const value = slider.valueAsNumber;
  const fraction = value / 100;
  flood.setAttribute(
    "d",
    `M632 256Q${460 - 135 * fraction} 277 650 292C${1000 + 75 * fraction} 320 ${414 - 245 * fraction} 302 ${209 - 320 * fraction} 430H${773 + 317 * fraction}Q${1140 + 200 * fraction} 272 680 273Q619 271 700 252Z`,
  );
  water.style.opacity = 0.36 + fraction * 0.64;
  level.textContent = `${(value * 0.04).toFixed(1)} m`;
}

slider.addEventListener("input", showLevel);
showLevel();
