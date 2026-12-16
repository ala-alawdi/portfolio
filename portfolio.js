import { architecture3D } from "./unet3d.js?v=8";
import { architecture3D as damageArchitecture3D } from "./damage3d.js?v=10";

function node(tag, className, value) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (value !== undefined) item.textContent = value;
  return item;
}

function picture(path, description) {
  const img = node("img");
  img.src = path;
  img.alt = description;
  return img;
}

function link(label, href, className = "") {
  const anchor = node("a", className, label);
  anchor.href = href;
  return anchor;
}

function tags(values = []) {
  const list = node("ul", "tags");
  list.setAttribute("aria-label", "Technologies");
  for (const value of values) list.append(node("li", "", value));
  return list;
}

function activateSlider(compare) {
  const range = compare.querySelector("input");
  function update() {
    compare.style.setProperty("--split", range.value + "%");
    range.setAttribute("aria-valuetext", range.value + " percent grayscale input");
  }
  range.addEventListener("input", update);
  update();
}

function bridgeDamageCompare(project) {
  const frame = node("div", "damage-compare");
  frame.style.setProperty("--split", "48%");
  const photo = picture(project.cover, project.coverAlt);
  photo.loading = "lazy";
  const outline = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  outline.setAttribute("class", "damage-outline");
  outline.setAttribute("viewBox", "0 0 1280 854");
  outline.setAttribute("preserveAspectRatio", "xMidYMid slice");
  outline.setAttribute("aria-hidden", "true");
  const contours = [
    "M 72 854 C 111 786 163 720 217 656 C 271 594 328 536 383 477 C 436 420 490 355 541 309 C 574 279 602 263 627 262 C 642 262 652 270 660 284 C 627 293 593 315 556 355 C 509 405 460 465 411 524 C 355 592 301 658 248 726 C 202 786 168 832 153 854 Z",
    "M 635 263 C 681 277 733 308 787 350 C 848 399 909 458 970 521 C 1030 584 1085 647 1134 712 C 1170 760 1201 808 1228 854 L 1179 854 C 1144 802 1109 752 1070 704 C 1016 638 963 580 904 522 C 845 463 787 411 732 371 C 690 340 656 315 624 293 Z"
  ];
  for (const shape of contours) {
    const underlay = document.createElementNS("http://www.w3.org/2000/svg", "path");
    underlay.setAttribute("d", shape);
    underlay.setAttribute("class", "damage-contour-shadow");
    const border = document.createElementNS("http://www.w3.org/2000/svg", "path");
    border.setAttribute("d", shape);
    border.setAttribute("class", "damage-contour");
    outline.append(underlay, border);
  }
  const line = node("span", "split-line");
  line.setAttribute("aria-hidden", "true");
  line.append(node("span", "grip"));
  const slider = node("input", "split-input");
  Object.assign(slider, { type: "range", min: 0, max: 100, value: 48 });
  slider.setAttribute("aria-label", "Reveal an illustrative outline of the visible bridge damage");
  slider.addEventListener("input", () => {
    frame.style.setProperty("--split", slider.value + "%");
    slider.setAttribute("aria-valuetext", slider.value + " percent unmarked bridge photo");
  });
  slider.setAttribute("aria-valuetext", "48 percent unmarked bridge photo");
  frame.append(photo, outline, line, slider,
    node("span", "img-label left-label", "Bridge photo"),
    node("span", "img-label right-label", "Illustrative outline"));
  return frame;
}

function projectCard(project) {
  const href = "./project.html?id=" + encodeURIComponent(project.id);
  const card = project.coverComparison ? node("article", "card") : link("", href, "card");
  const title = node("h3", "", project.title);
  title.id = "card-" + project.id;
  card.setAttribute("aria-labelledby", title.id);
  const cover = project.coverComparison ? bridgeDamageCompare(project) : picture(project.cover, project.coverAlt);
  if (!project.coverComparison) cover.loading = "lazy";
  const body = node("div", "card-body");
  const tail = node("div", "card-tail");
  tail.append(tags(project.tags), project.coverComparison ? link("View project", href, "card-action") : node("span", "card-action", "View project"));
  body.append(node("p", "category", project.category), title, node("p", "", project.summary));
  if (project.coverComparison) {
    const credit = node("p", "photo-credit", "Photo: ");
    credit.append(link("OregonDOT", "https://commons.wikimedia.org/wiki/File:Damaged_concrete.jpg"),
      document.createTextNode(" · "), link("CC BY 2.0", "https://creativecommons.org/licenses/by/2.0/"),
      document.createTextNode(" · outline added for illustration"));
    body.append(credit);
  }
  body.append(tail);
  card.append(cover, body);
  return card;
}

function selector(label, choices, selectedIndex = 0) {
  const container = node("label", "", label);
  const select = node("select");
  choices.forEach((choice) => select.append(node("option", "", choice)));
  select.selectedIndex = selectedIndex;
  container.append(select);
  return { container, select };
}

function comparison(config) {
  const section = node("section", "sample-view");
  const controls = node("div", "sample-controls");
  const model = selector("Model", config.models.map((entry) => entry.label), config.defaultModel ?? 0);
  const sample = selector("Page", []);
  controls.append(sample.container, model.container);
  const viewer = node("figure", "viewer");
  const compare = node("div", "compare");
  const output = node("img", "base");
  const input = node("img", "before");
  input.alt = "";
  const line = node("span", "split-line");
  line.append(node("span", "grip"));
  const range = node("input", "split-input");
  Object.assign(range, {type: "range", min: 0, max: 100, value: 47});
  range.setAttribute("aria-label", "Compare grayscale input on the left with predicted color on the right");
  compare.append(output, input, line, range, node("span", "img-label left-label", "Grayscale"), node("span", "img-label right-label", "Model output"));
  const caption = node("figcaption", "viewer-foot");
  const selected = node("span", "meta");
  caption.append(node("span", "", "Drag to compare"), selected);
  viewer.append(compare, caption);
  const modelInfo = node("div", "model-info");
  const modelNote = node("p");
  const notebook = node("a", "text-link", "View notebook");
  modelInfo.append(modelNote, notebook);
  const empty = node("div", "sample-empty");
  empty.append(node("h3", "", "No verified output image saved"), node("p", "", "This experiment is included in the project archive. Its images can be added when a labeled output is available."));
  function showSelection() {
    const selectedModel = config.models[model.select.selectedIndex];
    const entry = selectedModel.samples[sample.select.selectedIndex];
    if (!entry) return;
    input.src = entry.input;
    output.src = entry.output;
    output.alt = entry.label + " colored by " + selectedModel.label;
    selected.textContent = entry.label;
  }
  function showModel() {
    const selectedModel = config.models[model.select.selectedIndex];
    const previous = sample.select.selectedOptions[0]?.textContent;
    const choices = selectedModel.samples;
    sample.select.replaceChildren(...choices.map((entry) => node("option", "", entry.label)));
    const matchingPage = choices.findIndex((entry) => entry.label === previous);
    sample.select.selectedIndex = matchingPage < 0 ? 0 : matchingPage;
    sample.container.hidden = choices.length === 0;
    viewer.hidden = choices.length === 0;
    empty.hidden = choices.length > 0;
    modelNote.textContent = selectedModel.description ?? "";
    modelNote.hidden = !selectedModel.description;
    notebook.hidden = !selectedModel.notebook;
    if (selectedModel.notebook) notebook.href = selectedModel.notebook;
    if (choices.length) showSelection();
  }
  sample.select.addEventListener("change", showSelection);
  model.select.addEventListener("change", showModel);
  activateSlider(compare);
  showModel();
  section.append(node("h2", "", config.heading), controls, modelInfo, viewer, empty, node("p", "figure-caption", config.caption));
  return section;
}

function projectStudy(project) {
  const header = node("header", "study-header");
  header.append(node("p", "overline", project.category + " · " + project.context), node("h1", "", project.title), node("p", "study-intro", project.overview), tags(project.tags));
  const grid = node("div", "study-grid");
  const text = node("div");
  for (const entry of project.sections ?? []) {
    const section = node("section", "study-section");
    section.append(node("h2", "", entry.title), node("p", "", entry.text));
    text.append(section);
  }
  if (project.links?.length) {
    const links = node("div", "study-links");
    for (const entry of project.links) links.append(link(entry.label, entry.url));
    text.append(links);
  }
  grid.append(text);
  if (project.comparison) {
    grid.append(comparison(project.comparison));
  } else {
    const media = project.figure ?? { image: project.cover, alt: project.coverAlt };
    const figure = node("figure", "study-figure");
    figure.append(picture(media.image, media.alt));
    if (media.caption) figure.append(node("figcaption", "figure-caption", media.caption));
    grid.append(figure);
  }
  const sections = [header, grid];
  if (project.architecture3d) sections.push(architecture3D());
  if (project.damageArchitecture3d) sections.push(damageArchitecture3D());
  return sections;
}

document.querySelectorAll(".compare").forEach(activateSlider);
const cards = document.querySelector("#project-cards");
const study = document.querySelector("#case-study");
try {
  const response = await fetch("./projects.json?v=10");
  if (!response.ok) throw new Error("Project index unavailable");
  const projects = await response.json();
  if (cards) cards.replaceChildren(...projects.map(projectCard));
  if (study) {
    const id = new URLSearchParams(location.search).get("id");
    const project = projects.find((entry) => entry.id === id);
    if (project) {
      document.title = project.title + " | Ala Alawdi";
      study.replaceChildren(...projectStudy(project));
    } else {
      study.append(node("h1", "", "Project not found"), link("Browse all projects", "./#projects"));
    }
  }
} catch {
  const message = node("p", "", "The project index could not be loaded. ");
  message.append(link("Reload page", location.href));
  (cards ?? study).replaceChildren(message);
}
