const NS = "http://www.w3.org/2000/svg";

// The positions follow the actual forward pass in the Experiment 9 notebook.
// Channel counts are the output of each stage, and scale is relative to input.
const stages = [
  { id: "input", group: "input", code: "INK", label: "Grayscale input", channels: "1 channel", scale: "Full resolution", x: -6.35, y: 2.7, color: "#dce9f2", detail: "The single-channel manga page enters the generator. It is repeated to three channels and normalized for the pretrained ResNeXt encoder. The original grayscale page also skips directly to Decoder 0." },
  { id: "enc1", group: "encoder", code: "E1", label: "Stem · enc1", channels: "64 channels", scale: "1/2 resolution", x: -5.15, y: 2.1, color: "#66d8ff", detail: "The ResNeXt-50 stem applies its first convolution, batch normalization, and ReLU. Its 64-channel features are saved as the skip connection for Decoder 1. The Experiment 9 generator started from Experiment 7 weights." },
  { id: "enc2", group: "encoder", code: "E2", label: "Layer 1 · enc2", channels: "256 channels", scale: "1/4 resolution", x: -3.95, y: 1.25, color: "#55c7f7", detail: "Max pooling follows the stem, then ResNeXt layer 1 produces 256 feature channels. Those features are saved for Decoder 2." },
  { id: "enc3", group: "encoder", code: "E3", label: "Layer 2 · enc3", channels: "512 channels", scale: "1/8 resolution", x: -2.75, y: .4, color: "#4cb3ed", detail: "ResNeXt layer 2 reduces spatial resolution and expands the representation to 512 channels. Its output is paired with Decoder 3 through a skip connection." },
  { id: "enc4", group: "encoder", code: "E4", label: "Layer 3 · enc4", channels: "1,024 channels", scale: "1/16 resolution", x: -1.55, y: -.45, color: "#469ce6", detail: "ResNeXt layer 3 extracts 1,024-channel features. Decoder 4 receives these features after the bottleneck is upsampled." },
  { id: "bottleneck", group: "bottleneck", code: "B", label: "Layer 4 · bottleneck", channels: "2,048 channels", scale: "1/32 resolution", x: 0, y: -1.35, color: "#a78bfa", detail: "ResNeXt layer 4 is the deepest encoder stage: 2,048 channels at the smallest spatial resolution. The U-Net turns upward from here." },
  { id: "dec4", group: "decoder", code: "D4", label: "Decoder 4", channels: "256 channels", scale: "1/16 resolution", x: 1.55, y: -.45, color: "#8debd7", detail: "A transposed convolution upsamples the bottleneck. The model concatenates Encoder 4 features, then a two-convolution block produces 256 channels." },
  { id: "dec3", group: "decoder", code: "D3", label: "Decoder 3", channels: "128 channels", scale: "1/8 resolution", x: 2.75, y: .4, color: "#6ee5d0", detail: "The next upsampling stage concatenates Encoder 3 features and produces 128 channels." },
  { id: "dec2", group: "decoder", code: "D2", label: "Decoder 2", channels: "64 channels", scale: "1/4 resolution", x: 3.95, y: 1.25, color: "#56ddc7", detail: "Decoder 2 combines upsampled features with Encoder 2's 256-channel skip features and produces 64 channels." },
  { id: "dec1", group: "decoder", code: "D1", label: "Decoder 1", channels: "32 channels", scale: "1/2 resolution", x: 5.15, y: 2.1, color: "#46d1b9", detail: "Decoder 1 joins the upsampled features with the 64-channel stem output and produces 32 channels." },
  { id: "dec0", group: "decoder", code: "D0", label: "Decoder 0", channels: "32 channels", scale: "Full resolution", x: 6.3, y: 2.7, color: "#39c7a8", detail: "The final upsampling stage concatenates the original grayscale page with the decoder features and returns 32 full-resolution channels." },
  { id: "output", group: "output", code: "RGB", label: "RGB output", channels: "3 channels", scale: "Full resolution", x: 7.38, y: 2.7, color: "#ffc475", detail: "A 1×1 convolution reduces the final feature map to three channels, and a sigmoid produces the colorized page." },
];

const stageById = new Map(stages.map(stage => [stage.id, stage]));
const flow = stages.slice(0, -1).map((stage, index) => [stage.id, stages[index + 1].id]);
const skips = [["enc1", "dec1"], ["enc2", "dec2"], ["enc3", "dec3"], ["enc4", "dec4"]];

function svg(tag, attrs = {}) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
}

function shade(hex, factor) {
  return `rgb(${[1, 3, 5].map(at => Math.min(255, Math.round(parseInt(hex.slice(at, at + 2), 16) * factor))).join(",")})`;
}

export function architecture3D() {
  const section = document.createElement("section");
  section.className = "architecture-section unet-section";
  section.innerHTML = `<div class="architecture-heading"><div><p class="overline">Experiment 9 · Interactive architecture</p><h2>Follow the U-Net, layer by layer</h2></div><p>Trace the U from grayscale input through each ResNeXt encoder stage, then back up through the five decoder stages.</p></div>`;

  const frame = document.createElement("div");
  frame.className = "architecture-frame unet-frame";
  const scene = svg("svg", { viewBox: "0 0 1200 660", role: "group", "aria-label": "Interactive U-shaped 3D diagram of the Experiment 9 generator with individual encoder and decoder stages" });
  const badge = document.createElement("span");
  badge.className = "architecture-badge";
  badge.textContent = "DRAG TO ORBIT  ·  SELECT A STAGE";
  frame.append(scene, badge);

  const controls = document.createElement("div");
  controls.className = "architecture-controls";
  controls.innerHTML = `<label>Rotate <input type="range" min="-30" max="30" value="-10" aria-label="Rotate U-Net horizontally"></label><label>Tilt <input type="range" min="-5" max="25" value="10" aria-label="Tilt U-Net vertically"></label><button type="button">Reset view</button>`;
  const [rotate, tilt] = controls.querySelectorAll("input");
  const reset = controls.querySelector("button");
  const picker = document.createElement("label");
  picker.className = "architecture-picker";
  picker.textContent = "Inspect stage";
  const select = document.createElement("select");
  for (const stage of stages) {
    const option = document.createElement("option");
    option.value = stage.id;
    option.textContent = `${stage.code} · ${stage.label}`;
    select.append(option);
  }
  picker.append(select);
  controls.prepend(picker);

  const detail = document.createElement("div");
  detail.className = "architecture-detail unet-detail";
  detail.setAttribute("aria-live", "polite");
  let yaw = -10;
  let pitch = 10;
  let selected = "enc1";
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  function project(point) {
    const a = yaw * Math.PI / 180;
    const b = pitch * Math.PI / 180;
    const z0 = point.z ?? 0;
    const x = point.x * Math.cos(a) - z0 * Math.sin(a);
    const z = point.x * Math.sin(a) + z0 * Math.cos(a);
    const y = point.y * Math.cos(b) - z * Math.sin(b);
    const depth = point.y * Math.sin(b) + z * Math.cos(b);
    const perspective = 1 / (1 + depth / 30);
    return { x: 570 + x * 73 * perspective, y: 330 - y * 90 * perspective, depth };
  }

  function polygon(points, fill, stroke, width = 1.5) {
    return svg("polygon", { points: points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "), fill, stroke, "stroke-width": width });
  }

  function updateDetail() {
    const stage = stageById.get(selected);
    select.value = selected;
    detail.replaceChildren();
    const heading = document.createElement("h3");
    heading.textContent = stage.label;
    const meta = document.createElement("p");
    meta.className = "unet-stage-meta";
    meta.textContent = `${stage.channels}  ·  ${stage.scale}`;
    const copy = document.createElement("p");
    copy.textContent = stage.detail;
    detail.append(heading, meta, copy);
  }

  function choose(id) {
    selected = id;
    updateDetail();
    render();
  }

  function render() {
    scene.replaceChildren();
    const defs = svg("defs");
    const bg = svg("linearGradient", { id: "unet-bg", x1: "0%", y1: "0%", x2: "100%", y2: "100%" });
    bg.append(svg("stop", { offset: "0%", "stop-color": "#102b43" }), svg("stop", { offset: "55%", "stop-color": "#071526" }), svg("stop", { offset: "100%", "stop-color": "#0b1021" }));
    const glow = svg("filter", { id: "unet-glow", x: "-100%", y: "-100%", width: "300%", height: "300%" });
    glow.append(svg("feGaussianBlur", { stdDeviation: 12 }));
    defs.append(bg, glow);
    scene.append(defs, svg("rect", { x: 0, y: 0, width: 1200, height: 660, fill: "url(#unet-bg)" }));
    scene.append(svg("path", { d: "M 24 35 H 116 M 24 35 V 67 M 1176 35 H 1084 M 1176 35 V 67 M 24 625 H 116 M 24 625 V 593 M 1176 625 H 1084 M 1176 625 V 593", fill: "none", stroke: "#6bcfeb", "stroke-opacity": .38, "stroke-width": 1.5 }));

    for (let x = -100; x <= 1300; x += 60) scene.append(svg("path", { d: `M ${x} 660 L ${570 + (x - 570) * .36} 245`, fill: "none", stroke: "#7ac6ee", "stroke-opacity": .05 }));
    for (let y = 300; y <= 660; y += 42) scene.append(svg("path", { d: `M 0 ${y} H 1200`, fill: "none", stroke: "#7ac6ee", "stroke-opacity": .05 }));

    const positions = new Map(stages.map(stage => [stage.id, project(stage)]));
    const label = (value, x, y, color = "#a8c9df") => {
      const text = svg("text", { x, y, fill: color, "font-family": "monospace", "font-size": 15, "letter-spacing": 3, "font-weight": 700 });
      text.textContent = value;
      scene.append(text);
    };
    label("RESNEXT-50 ENCODER", 73, 56, "#69cfff");
    label("U-NET DECODER", 813, 56, "#66e8c9");
    label("SKIP CONNECTIONS", 490, 105, "#b4a4f5");

    const addPath = (d, color, width, opacity = 1, dash = null) => {
      const path = svg("path", { d, fill: "none", stroke: color, "stroke-width": width, "stroke-opacity": opacity, "stroke-linecap": "round", "stroke-linejoin": "round" });
      if (dash) path.setAttribute("stroke-dasharray", dash);
      scene.append(path);
      return path;
    };
    for (const [from, to] of skips) {
      const a = positions.get(from), b = positions.get(to);
      const d = `M ${a.x.toFixed(1)} ${(a.y - 20).toFixed(1)} Q ${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2 - 25).toFixed(1)} ${b.x.toFixed(1)} ${(b.y - 20).toFixed(1)}`;
      addPath(d, "#a78bfa", 11, .13);
      addPath(d, "#bcb0ff", 1.7, .7, "7 7");
    }
    const rawStart = positions.get("input"), rawEnd = positions.get("dec0");
    addPath(`M ${rawStart.x} ${rawStart.y - 24} Q 570 -16 ${rawEnd.x} ${rawEnd.y - 24}`, "#97b7d1", 1.4, .53, "4 9");
    const rawLabel = svg("text", { x: 570, y: 76, "text-anchor": "middle", fill: "#9cb6ca", "font-family": "monospace", "font-size": 12, "letter-spacing": 1.5 });
    rawLabel.textContent = "RAW INPUT SKIP TO D0";
    scene.append(rawLabel);

    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const [index, [from, to]] of flow.entries()) {
      const a = positions.get(from), b = positions.get(to);
      const color = index < 5 ? "#55bbef" : index < 10 ? "#66e8c9" : "#ffc475";
      const d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      addPath(d, color, 14, .12);
      addPath(d, color, 3.2, .88);
      if (motion) {
        const particle = svg("circle", { r: 3.6, fill: "#f5ffff", opacity: .9, "aria-hidden": "true" });
        particle.append(svg("animateMotion", { path: d, dur: `${1.6 + index * .09}s`, repeatCount: "indefinite" }));
        scene.append(particle);
      }
    }

    const ordered = [...stages].sort((a, b) => positions.get(b.id).depth - positions.get(a.id).depth);
    for (const stage of ordered) {
      const w = stage.group === "bottleneck" ? 1.02 : stage.group === "input" || stage.group === "output" ? .77 : .9;
      const h = stage.group === "bottleneck" ? .7 : .64;
      const d = .62;
      const corners = [
        [-w/2,-h/2,-d/2], [w/2,-h/2,-d/2], [w/2,h/2,-d/2], [-w/2,h/2,-d/2],
        [-w/2,-h/2,d/2], [w/2,-h/2,d/2], [w/2,h/2,d/2], [-w/2,h/2,d/2],
      ].map(([x,y,z]) => project({ x: stage.x + x, y: stage.y + y, z }));
      const center = positions.get(stage.id);
      const group = svg("g", { role: "button", tabindex: 0, "aria-label": `${stage.label}, ${stage.channels}, ${stage.scale}. ${stage.detail}` });
      const edge = selected === stage.id ? "#ffffff" : stage.color;
      if (selected === stage.id) group.append(svg("circle", { cx: center.x, cy: center.y, r: 57, fill: stage.color, opacity: .55, filter: "url(#unet-glow)" }));
      group.append(polygon([corners[3], corners[2], corners[6], corners[7]], shade(stage.color, .32), edge));
      group.append(polygon([corners[1], corners[2], corners[6], corners[5]], shade(stage.color, .22), edge));
      group.append(polygon([corners[4], corners[5], corners[6], corners[7]], shade(stage.color, .43), edge, selected === stage.id ? 2.3 : 1.5));
      for (const t of [.33, .66]) {
        const layer = [
          [-w/2,-h/2,-d/2 + t*d], [w/2,-h/2,-d/2 + t*d],
          [w/2,h/2,-d/2 + t*d], [-w/2,h/2,-d/2 + t*d],
        ].map(([x,y,z]) => project({ x: stage.x + x, y: stage.y + y, z }));
        group.append(svg("polygon", { points: layer.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "), fill: "none", stroke: stage.color, "stroke-opacity": .25, "stroke-width": 1 }));
      }
      const code = svg("text", { x: center.x.toFixed(1), y: (center.y + 5).toFixed(1), "text-anchor": "middle", fill: "#f5fbff", "font-family": "monospace", "font-size": 16, "font-weight": 700, stroke: "#091522", "stroke-width": 3, "paint-order": "stroke" });
      code.textContent = stage.code;
      const name = svg("text", { x: center.x.toFixed(1), y: (center.y + 48).toFixed(1), "text-anchor": "middle", fill: stage.color, "font-family": "monospace", "font-size": 12, "font-weight": 700, stroke: "#091522", "stroke-width": 3, "paint-order": "stroke" });
      name.textContent = stage.label.replace(" · enc1", "").replace(/ · enc[2-4]/, "").replace(" · bottleneck", "");
      group.append(code, name);
      group.addEventListener("click", () => choose(stage.id));
      group.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(stage.id); } });
      scene.append(group);
    }
  }

  select.addEventListener("change", () => choose(select.value));
  rotate.addEventListener("input", () => { yaw = Number(rotate.value); render(); });
  tilt.addEventListener("input", () => { pitch = Number(tilt.value); render(); });
  reset.addEventListener("click", () => { yaw = -10; pitch = 10; rotate.value = yaw; tilt.value = pitch; render(); });
  scene.addEventListener("pointerdown", event => {
    if (event.target.closest("g[role='button']")) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    scene.setPointerCapture(event.pointerId);
  });
  scene.addEventListener("pointermove", event => {
    if (!dragging) return;
    yaw = Math.max(-30, Math.min(30, yaw + (event.clientX - lastX) * .22));
    pitch = Math.max(-5, Math.min(25, pitch - (event.clientY - lastY) * .17));
    lastX = event.clientX; lastY = event.clientY;
    rotate.value = yaw; tilt.value = pitch; render();
  });
  scene.addEventListener("pointerup", () => { dragging = false; });
  scene.addEventListener("pointercancel", () => { dragging = false; });

  choose("enc1");
  section.append(frame, controls, detail);
  const note = document.createElement("p");
  note.className = "figure-caption";
  note.textContent = "Generator architecture from the Experiment 9 notebook. Four ResNeXt skip features and the raw input connect across the U. PatchGAN, VGG-19 perceptual loss, L1 loss, and edge loss are training components; this view shows the generator's forward pass.";
  section.append(note);
  return section;
}
