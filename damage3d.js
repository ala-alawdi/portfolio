const NS = "http://www.w3.org/2000/svg";

// The positions follow ResNeXtUNet.forward in experiment_2_resnext50.ipynb.
// Channel counts are outputs of the named stage for a 256 × 256 input.
const stages = [
  { id: "enc256", group: "encoder", code: "E256", label: "Full-size skip · enc256", display: "Full-size", channels: "24 channels", scale: "256 × 256", x: -6.0, y: 2.75, color: "#91e1fb", detail: "A two-convolution block preserves full-resolution image detail before the pretrained backbone. Its 24 channels skip to the last decoder stage to help retain fine cracks." },
  { id: "enc128", group: "encoder", code: "E128", label: "ResNeXt stem · enc128", display: "Stem", channels: "64 channels", scale: "128 × 128", x: -4.8, y: 2.18, color: "#77d5fa", detail: "The pretrained ResNeXt-50 stem reduces the image to 128 × 128 and produces 64 channels. This feature map skips to Decoder 128." },
  { id: "enc64", group: "encoder", code: "E64", label: "Layer 1 · enc64", display: "Layer 1", channels: "256 channels", scale: "64 × 64", x: -3.6, y: 1.35, color: "#65c7f5", detail: "Max pooling and ResNeXt layer 1 produce 256 channels at 64 × 64. These features connect to Decoder 64." },
  { id: "enc32", group: "encoder", code: "E32", label: "Layer 2 · enc32", display: "Layer 2", channels: "512 channels", scale: "32 × 32", x: -2.4, y: .52, color: "#55b7ee", detail: "ResNeXt layer 2 expands the representation to 512 channels while reducing it to 32 × 32. Its output skips to Decoder 32." },
  { id: "enc16", group: "encoder", code: "E16", label: "Layer 3 · enc16", display: "Layer 3", channels: "1,024 channels", scale: "16 × 16", x: -1.2, y: -.3, color: "#489fe4", detail: "ResNeXt layer 3 produces 1,024 channels at 16 × 16. Decoder 16 later combines these features with the upsampled bottleneck." },
  { id: "bottleneck", group: "bottleneck", code: "E8", label: "Layer 4 · enc8", display: "Layer 4", channels: "2,048 channels", scale: "8 × 8", x: .25, y: -1.18, color: "#ac91f6", detail: "The deepest ResNeXt layer produces 2,048 channels at 8 × 8. This representation feeds both the U-Net decoder and the separate image-level crack score head." },
  { id: "dec16", group: "decoder", code: "D16", label: "Decoder 16", display: "Up 16", channels: "384 channels", scale: "16 × 16", x: 1.7, y: -.3, color: "#ffc08d", detail: "The bottleneck is upsampled and concatenated with Encoder 16 features. Two convolutions produce 384 channels." },
  { id: "dec32", group: "decoder", code: "D32", label: "Decoder 32", display: "Up 32", channels: "192 channels", scale: "32 × 32", x: 2.9, y: .52, color: "#ffae7e", detail: "This decoder combines upsampled features with Encoder 32's skip connection and produces 192 channels." },
  { id: "dec64", group: "decoder", code: "D64", label: "Decoder 64", display: "Up 64", channels: "96 channels", scale: "64 × 64", x: 4.1, y: 1.35, color: "#ff9e74", detail: "This stage joins Encoder 64 features with the upward path and produces 96 channels." },
  { id: "dec128", group: "decoder", code: "D128", label: "Decoder 128", display: "Up 128", channels: "48 channels", scale: "128 × 128", x: 5.3, y: 2.18, color: "#ff8f6e", detail: "This stage combines the ResNeXt stem features with the upward path and produces 48 channels." },
  { id: "dec256", group: "decoder", code: "D256", label: "Decoder 256", display: "Up 256", channels: "24 channels", scale: "256 × 256", x: 6.35, y: 2.75, color: "#ff806e", detail: "The final decoder returns to the original image size and concatenates the 24-channel full-resolution skip features." },
  { id: "mask", group: "output", code: "MASK", label: "Crack mask head", display: "Crack map", channels: "1 channel", scale: "256 × 256", x: 7.35, y: 2.75, color: "#ff6e68", detail: "A 1 × 1 convolution predicts a crack logit at every pixel. The displayed mask is derived from these pixel-level predictions." },
  { id: "score", group: "output", code: "SCORE", label: "Image-level crack head", display: "Crack score", channels: "1 score", scale: "Whole image", x: 2.2, y: -2.35, color: "#f8cf75", detail: "Adaptive max pooling compresses the 2,048 bottleneck channels, then a linear layer predicts whether the whole image contains a crack." },
];

const stageById = new Map(stages.map(stage => [stage.id, stage]));
const flow = stages.slice(0, -2).map((stage, index) => [stage.id, stages[index + 1].id]);
const skips = [["enc256", "dec256"], ["enc128", "dec128"], ["enc64", "dec64"], ["enc32", "dec32"], ["enc16", "dec16"]];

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
  section.className = "architecture-section unet-section damage-architecture";
  section.innerHTML = `<div class="architecture-heading"><div><p class="overline">Structural damage · Interactive architecture</p><h2>Inside the crack detector</h2></div><p>Explore the ResNeXt-50 encoder, five skip connections, U-Net decoder, and two prediction heads.</p></div>`;

  const frame = document.createElement("div");
  frame.className = "architecture-frame unet-frame";
  const scene = svg("svg", { viewBox: "0 0 1200 660", role: "group", "aria-label": "Interactive 3D diagram of the structural crack detector with individual ResNeXt encoder and U-Net decoder stages" });
  const badge = document.createElement("span");
  badge.className = "architecture-badge";
  badge.textContent = "DRAG TO ORBIT  ·  SELECT A STAGE";
  frame.append(scene, badge);

  const controls = document.createElement("div");
  controls.className = "architecture-controls";
  controls.innerHTML = `<label>Rotate <input type="range" min="-30" max="30" value="-10" aria-label="Rotate crack detector horizontally"></label><label>Tilt <input type="range" min="-5" max="25" value="10" aria-label="Tilt crack detector vertically"></label><button type="button">Reset view</button>`;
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
  let selected = "enc128";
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
    const bg = svg("linearGradient", { id: "damage-bg", x1: "0%", y1: "0%", x2: "100%", y2: "100%" });
    bg.append(svg("stop", { offset: "0%", "stop-color": "#132d3d" }), svg("stop", { offset: "55%", "stop-color": "#111a2a" }), svg("stop", { offset: "100%", "stop-color": "#261c27" }));
    const glow = svg("filter", { id: "damage-glow", x: "-100%", y: "-100%", width: "300%", height: "300%" });
    glow.append(svg("feGaussianBlur", { stdDeviation: 12 }));
    defs.append(bg, glow);
    scene.append(defs, svg("rect", { x: 0, y: 0, width: 1200, height: 660, fill: "url(#damage-bg)" }));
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
    label("CRACK DECODER", 813, 56, "#ff9e74");
    label("SKIP FEATURES", 490, 105, "#b4a4f5");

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
    const branchStart = positions.get("bottleneck"), branchEnd = positions.get("score");
    const branch = `M ${branchStart.x.toFixed(1)} ${branchStart.y.toFixed(1)} Q ${((branchStart.x + branchEnd.x) / 2).toFixed(1)} ${(branchEnd.y + 40).toFixed(1)} ${branchEnd.x.toFixed(1)} ${branchEnd.y.toFixed(1)}`;
    addPath(branch, "#f8cf75", 13, .13);
    addPath(branch, "#f8cf75", 2.8, .85);
    const branchLabel = svg("text", { x: 713, y: 604, "text-anchor": "middle", fill: "#f8cf75", "font-family": "monospace", "font-size": 12, "letter-spacing": 1.5 });
    branchLabel.textContent = "IMAGE-LEVEL SCORE";
    scene.append(branchLabel);

    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const [index, [from, to]] of flow.entries()) {
      const a = positions.get(from), b = positions.get(to);
      const color = index < 5 ? "#55bbef" : "#ff9e74";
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
      if (selected === stage.id) group.append(svg("circle", { cx: center.x, cy: center.y, r: 57, fill: stage.color, opacity: .55, filter: "url(#damage-glow)" }));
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
      name.textContent = stage.display;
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

  choose("enc128");
  section.append(frame, controls, detail);
  const note = document.createElement("p");
  note.className = "figure-caption";
  note.textContent = "Conceptual 3D view based on the ResNeXtUNet implementation. The current model predicts a pixel-level crack map and a whole-image crack score; damage type and severity are future goals.";
  section.append(note);
  return section;
}
