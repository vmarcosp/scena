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
          "Mia can’t open the review or comment. Restart Scena with the same volume to recover the discussion.",
        ]
      : !on(laptop)
        ? [
            "The review stays open.",
            "Mia can still read and comment. Publish edits to the same review ID to keep the link and discussion.",
          ]
        : initial;
    resultTitle.textContent = title;
    resultText.textContent = detail;
  });
}

// The same copper strands carry the file out and the discussion back.
const find = (selector) => document.querySelector(selector);
const strands = find(".silk .outbound");
for (let i = 0; i < 72; i++) {
  const t = i / 71;
  const strand = document.createElementNS("http://www.w3.org/2000/svg", "path");
  strand.setAttribute(
    "d",
    `M-600 ${40 + 215 * t} C-280 ${500 * t} -116 ${290 - 285 * t} 12 119
     S205 ${260 * t} 298 ${119 + 65 * t}
     C390 ${280 - 185 * t} 423 ${92 + 66 * t} 538 121`,
  );
  strand.setAttribute("stroke", `hsl(${17 + t * 12} 75% ${36 + t * 24}%)`);
  strands.append(strand);
}
find(".inbound").append(
  ...Array.from(strands.children, (path) => path.cloneNode()),
);

const steps = [...document.querySelectorAll("#steps button")];
const pages = [...document.querySelectorAll(".spread")];
function show(index) {
  pages.forEach((page, i) => {
    page.hidden = i !== index;
    if (i === index) steps[i].setAttribute("aria-current", "step");
    else steps[i].removeAttribute("aria-current");
  });
  const heading = pages[index].querySelector("h2");
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  find("#tour").scrollIntoView();
}
find("#start").onclick = () => show(0);
steps.forEach((step, i) => (step.onclick = () => show(i)));
pages.forEach((page, i) => {
  const next = page.querySelector("[data-next]");
  if (next) next.onclick = () => show(i + 1);
});

function choose(selector, update) {
  const buttons = [...document.querySelectorAll(selector)];
  function select(button) {
    buttons.forEach((item) =>
      item.setAttribute("aria-pressed", String(item === button)),
    );
    update(button);
  }
  buttons.forEach((button) => (button.onclick = () => select(button)));
  select(buttons.find(on));
}

const hosts = {
  compose: {
    title: find("#recipe h3").textContent,
    description: find("#recipe p").textContent,
    deploy:
      "Point both DNS records at your host. Choose a reachable interface for Caddy or configure your proxy. Run docker compose up -d --wait in the generated directory.",
  },
  portainer: {
    title: "A Docker host with Portainer",
    description:
      "Use Docker Standalone. Connect the stack to the proxy network and keep the data directory on that host.",
    deploy:
      "Point both names at your proxy. Import compose.yaml and .env into Portainer, prepare the host paths and deploy the stack on the shared network.",
  },
  fly: {
    title: "One Fly Machine and a volume",
    description:
      "Pick one region for both. The wizard generates the configuration files. You provision the storage and deploy the app.",
    deploy:
      "Create the volume, transfer the configuration and secret, then deploy one Machine. Attach both names and set up their certificates.",
  },
};
const guide = find("#guide");

choose("[data-host]", (button) => {
  const host = button.dataset.host;
  const recipe = hosts[host];
  find("#recipe h3").textContent = recipe.title;
  find("#recipe p").textContent = recipe.description;
  find("#recipe code").textContent = "scena hosted setup --target " + host;
  find("#deploy").textContent = recipe.deploy;
  find("#claim").textContent =
    "scena hosted bootstrap --data-dir " +
    (host === "fly" ? "/mnt/scena/data" : "/data");
  const path = "/docs/" + (host === "compose" ? "deploy" : host) + "/";
  if (guide) {
    guide.href = path;
    guide.textContent = "Set up " + button.textContent.trim() + " →";
  } else {
    find("#manual").textContent = "scena.marcos.id" + path;
  }
});
choose("button[data-route]", (button) => {
  const route = button.dataset.route;
  find("#routing").dataset.route = route;
  find("#routing p").textContent =
    route === "app"
      ? "Scena checks who signed in, enforces access and saves Mia’s comments on the app host."
      : "The preview host runs the proposal in a sandbox. It can’t serve the app’s private API.";
});
function loginStage(id) {
  for (const name of ["signin", "bootstrap", "connected"]) {
    find("#" + name).hidden = id !== name;
  }
}
choose("[data-sso]", (button) => {
  find("#callback").textContent =
    "https://reviews.example.org/auth/callback/" + button.dataset.sso;
  find("#issuer").textContent =
    button.dataset.sso === "google"
      ? "Use https://accounts.google.com as the issuer in the setup wizard."
      : "Use the exact issuer URL from your company’s OIDC discovery document.";
  find("#login").textContent = "Continue with " + button.textContent.trim();
  loginStage("signin");
});
find("#login").onclick = () => {
  loginStage("bootstrap");
  find("#connect").focus({ preventScroll: true });
  find(".login").scrollIntoView({ block: "nearest" });
};
find("#connect").onclick = () => {
  loginStage("connected");
  find("#connected button").focus({ preventScroll: true });
  find("#connected").scrollIntoView({ block: "nearest" });
};

const ticket = find("#timetable").content;
document
  .querySelectorAll(".ticket")
  .forEach((element) => element.append(ticket.cloneNode(true)));
function depart(section, time) {
  const times = document.querySelectorAll(section + " [data-time]");
  times.forEach((button) =>
    button.setAttribute("aria-pressed", String(button.dataset.time === time)),
  );
  find(section + " .margin").textContent =
    time === "15"
      ? "You miss the ferry by 5 minutes."
      : `You have ${time - 20} minutes to spare.`;
}
for (const section of ["#create", "#review"]) {
  document.querySelectorAll(section + " [data-time]").forEach((button) => {
    button.onclick = () => {
      depart(section, button.dataset.time);
      if (button.classList.contains("pinned")) thread.hidden = false;
      if (section === "#review" && !find("#draft").hidden) setTarget();
    };
  });
}
find("#generate").onclick = () => {
  find("#generate").hidden = true;
  find("#local").hidden = false;
  find("#local").scrollIntoView({ block: "nearest" });
};
find("#publish").onclick = () => {
  depart("#review", find("#create [aria-pressed=true]").dataset.time);
  show(4);
};

const rights = {
  Viewer: "Mia can open the proposal and try the timetable.",
  Commenter: "Mia can also pin feedback to a departure and reply in threads.",
  Editor: "Mia can comment and publish a new revision to this review.",
};
const draft = find("#draft");
const message = find("#message");
const thread = find("#thread");
const pin = find("#pin");
const comment = find("#comment");
function updateReview() {
  const viewer = find("#role").textContent === "Viewer";
  find("#permission").hidden = !viewer;
  comment.hidden = viewer || !pin.hidden || !draft.hidden;
  const instruction = find("#instruction");
  if (viewer) {
    instruction.textContent =
      "Mia can try the timetable. To comment, she needs Alex to grant Commenter or Editor access.";
  } else if (!find("#resolved").hidden) {
    instruction.textContent =
      "Mia can now catch the 6:40 pm ferry with 20 minutes to spare. Pin 1 still points to the departure she commented on.";
  } else if (pin.hidden) {
    instruction.textContent =
      "Pick a departure and click Comment. Edit Mia’s note, then post it to pin the thread to that time.";
  } else {
    instruction.textContent =
      "Open pin 1 to follow the discussion. Try the later departure after Alex publishes, then resolve the thread.";
  }
}
choose("[data-role]", (button) => {
  find("#rights").textContent = rights[button.dataset.role];
  find("#role").textContent = button.dataset.role;
  draft.hidden = true;
  updateReview();
});
find("#permission").onclick = () => show(4);
function setTarget() {
  find("#target").textContent = find("#review [aria-pressed=true]").textContent;
}
comment.onclick = () => {
  setTarget();
  draft.hidden = false;
  message.value =
    "Can we add a later ferry for people who need more time to walk?";
  updateReview();
  message.focus({ preventScroll: true });
  draft.scrollIntoView({ block: "nearest" });
};
find("#cancel").onclick = () => {
  draft.hidden = true;
  updateReview();
  comment.focus();
};
find("#post").onclick = () => {
  message.setCustomValidity(
    message.value.trim() ? "" : "Write a comment first.",
  );
  if (!message.reportValidity()) return;
  find("#quote").textContent = find("#target").textContent;
  find("#body").textContent = message.value.trim();
  const target = find("#review [aria-pressed=true]");
  target.classList.add("pinned");

  draft.hidden = true;
  pin.hidden = thread.hidden = false;
  updateReview();
  thread.scrollIntoView({ block: "nearest" });
};
pin.onclick = () => {
  thread.hidden = !thread.hidden;
  if (!thread.hidden) thread.scrollIntoView({ block: "nearest" });
};
find("#revise").onclick = () => {
  find("#version").textContent = "Revision 2";
  find('#review [data-time="40"]').hidden = false;
  find("#reply").hidden = false;
  find("#revise").hidden = true;
  find("#review .window").scrollIntoView({ block: "nearest" });
};
find("#resolve").onclick = () => {
  find("#resolve").hidden = true;
  find("#resolved").hidden = false;
  find("#resolved").scrollIntoView({ block: "nearest" });
  pin.textContent = "Thread 1 · Resolved";
  updateReview();
};
find("#reset").onclick = () => {
  for (const control of [laptop, server]) if (!on(control)) control.click();
  for (const attr of ["host", "route", "sso", "role"])
    find("button[data-" + attr + "]").click();
  find("#identity details").open = false;
  for (const section of ["#create", "#review"]) depart(section, "25");
  for (const selector of ["#generate", "#revise", "#resolve"])
    find(selector).hidden = false;
  for (const selector of [
    "#local",
    "#pin",
    "#thread",
    "#resolved",
    "#reply",
    '#review [data-time="40"]',
  ])
    find(selector).hidden = true;
  find(".pinned")?.classList.remove("pinned");
  find("#version").textContent = "Revision 1";
  pin.textContent = "Thread 1";
  message.value = find("#body").textContent = "";
  updateReview();
  show(0);
};
