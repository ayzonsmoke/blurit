"use strict";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  root = document.documentElement;
let timer;
function toast(msg) {
  $("#toast").textContent = msg;
  $("#toast").classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => $("#toast").classList.remove("show"), 2800);
}
$(".git").setAttribute("aria-label", "View source on GitHub");
$("summary").setAttribute("aria-label", "More tools");
const storageKey = document.body.className + "-theme";
try {
  root.dataset.theme = localStorage.getItem(storageKey) || root.dataset.theme;
} catch {}
$("#theme").onclick = () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(storageKey, root.dataset.theme);
  } catch {}
};
document.addEventListener("click", (e) => {
  if (!e.target.closest("details")) $("details").open = false;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("details").open = false;
});
function download(blob, name) {
  if (!blob) return toast("Export failed. Try a smaller file.");
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied to clipboard");
  } catch {
    toast("Clipboard blocked. Select and copy manually.");
  }
}
function files(load) {
  let picker = $("#file");
  picker.onchange = () => {
    if (picker.files[0]) load(picker.files[0]);
    picker.value = "";
  };
  document.ondragover = (e) => {
    if (e.dataTransfer.types.includes("Files")) {
      e.preventDefault();
      root.classList.add("drag");
    }
  };
  document.ondragleave = (e) => {
    if (!e.relatedTarget) root.classList.remove("drag");
  };
  document.ondrop = (e) => {
    root.classList.remove("drag");
    if (e.dataTransfer.files.length) {
      e.preventDefault();
      load(e.dataTransfer.files[0]);
    }
  };
}

const canvas = $("canvas"),
  ctx = canvas.getContext("2d", { willReadFrequently: true }),
  board = $("#board"),
  source = document.createElement("canvas"),
  scratch = document.createElement("canvas");
let masks = [],
  historyBack = [],
  future = [],
  mode = "solid",
  color = "#1a1c27",
  zoom = 1,
  drag = null,
  version = 0,
  loading = 0,
  scanning = false;
function controls() {
  $("#colors").hidden = mode !== "solid";
  $("#strength").hidden = mode === "solid";
  all("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === mode));
  all("#colors button").forEach((b) => b.setAttribute("aria-pressed", b.title === color));
  $("#hint").textContent =
    mode === "solid"
      ? "Draw an opaque box to hide private details."
      : "For decoration only. Use Solid to cover sensitive information.";
}
for (let hex of ["#1a1c27", "#ffffff", "#e45534", "#f4bb45", "#246ce2", "#9459dd"]) {
  let b = document.createElement("button");
  b.style.background = hex;
  b.title = hex;
  b.setAttribute("aria-label", "Use " + hex);
  b.onclick = () => {
    color = hex;
    controls();
  };
  $("#colors").append(b);
}
all("[data-mode]").forEach(
  (b) =>
    (b.onclick = () => {
      mode = b.dataset.mode;
      controls();
    }),
);
let panning = false;
function pan(enabled) {
  panning = enabled;
  $("#pan").setAttribute("aria-pressed", enabled);
  canvas.style.cursor = enabled ? "grab" : "crosshair";
  canvas.style.touchAction = enabled ? "auto" : "none";
}
$("#pan").onclick = () => pan(!panning);
function fit() {
  $("#pan").hidden = zoom === 1;
  if (zoom === 1) pan(false);
  let k =
    Math.min((board.clientWidth - 46) / canvas.width, (board.clientHeight - 46) / canvas.height) *
    zoom;
  let w = canvas.width * k,
    h = canvas.height * k;
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  canvas.style.margin = Math.max(0, (board.clientHeight - h) / 2) + "px auto";
  $("#zoom").textContent = zoom === 1 ? "Fit" : Math.round(100 * zoom) + "%";
  $("#minus").disabled = zoom <= 1;
  $("#plus").disabled = zoom >= 5;
}
$("#zoom").onclick = () => {
  zoom = 1;
  fit();
};
$("#minus").onclick = () => {
  zoom -= 0.5;
  fit();
};
$("#plus").onclick = () => {
  zoom += 0.5;
  fit();
};
new ResizeObserver(fit).observe(board);
function paint() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0);
  for (let m of [...masks].sort(
    (a, b) => Number(a.mode === "solid") - Number(b.mode === "solid"),
  )) {
    let { x, y, w, h, strength } = m;
    ctx.save();
    if (m.mode === "solid") {
      ctx.fillStyle = m.color;
      ctx.fillRect(x, y, w, h);
    } else if (m.mode === "pixel") {
      scratch.width = Math.max(1, Math.floor(w / strength));
      scratch.height = Math.max(1, Math.floor(h / strength));
      scratch.getContext("2d").drawImage(source, x, y, w, h, 0, 0, scratch.width, scratch.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(scratch, x, y, w, h);
    } else {
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      if ("filter" in ctx) {
        ctx.filter = "blur(" + strength + "px)";
        ctx.drawImage(source, 0, 0);
      } else {
        ctx.fillStyle = "#1a1c27";
        ctx.fillRect(x, y, w, h);
      }
    }
    ctx.restore();
  }
}
function update() {
  paint();
  $("#count").textContent = masks.length;
  $("#undo").disabled = !historyBack.length;
  $("#redo").disabled = !future.length;
  $("#clear").disabled = !masks.length;
  let box = $("#masks");
  box.replaceChildren();
  masks.forEach((m, i) => {
    let row = document.createElement("div"),
      n = document.createElement("i"),
      gap = document.createElement("span"),
      b = document.createElement("button");
    row.className = "row mask";
    n.textContent = i + 1;
    gap.className = "grow";
    b.textContent = "×";
    b.setAttribute("aria-label", "Remove mask " + (i + 1));
    b.onclick = () => change(masks.filter((other) => other !== m));
    row.append(
      n,
      m.auto ? "Detected · Solid" : { solid: "Solid", blur: "Blur", pixel: "Pixelated" }[m.mode],
      gap,
      b,
    );
    box.prepend(row);
  });
  if (!masks.length) box.append("Drag on the image to add a mask.");
}
function change(next) {
  historyBack.push(masks);
  if (historyBack.length > 75) historyBack.shift();
  masks = next;
  future = [];
  update();
}
$("#undo").onclick = () => {
  future.push(masks);
  masks = historyBack.pop();
  update();
};
$("#redo").onclick = () => {
  historyBack.push(masks);
  masks = future.pop();
  update();
};
$("#clear").onclick = () => change([]);
document.onkeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    $(e.shiftKey ? "#redo" : "#undo").click();
  }
  if (e.key === "Escape") {
    drag = null;
    paint();
  }
};
function point(e) {
  let r = canvas.getBoundingClientRect();
  return [
    Math.min(canvas.width, Math.max(0, ((e.clientX - r.left) * canvas.width) / r.width)),
    Math.min(canvas.height, Math.max(0, ((e.clientY - r.top) * canvas.height) / r.height)),
  ];
}
function rect(e) {
  let [a, b] = drag.start,
    [c, d] = point(e),
    x = Math.floor(Math.min(a, c)),
    y = Math.floor(Math.min(b, d));
  return {
    x,
    y,
    w: Math.ceil(Math.max(a, c)) - x,
    h: Math.ceil(Math.max(b, d)) - y,
    mode,
    color,
    strength: +$("#strength input").value,
  };
}
canvas.onpointerdown = (e) => {
  if (drag || e.button !== 0) return;
  if (panning && e.pointerType === "touch") return;
  canvas.setPointerCapture(e.pointerId);
  drag = {
    start: point(e),
    id: e.pointerId,
    left: board.scrollLeft + e.clientX,
    top: board.scrollTop + e.clientY,
  };
};
canvas.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  if (panning) {
    board.scrollTo(drag.left - e.clientX, drag.top - e.clientY);
    return;
  }
  paint();
  let { x, y, w, h } = rect(e);
  ctx.save();
  ctx.fillStyle = mode === "solid" ? color : "#ef663e66";
  ctx.fillRect(x, y, w, h);
  ctx.restore();
};
canvas.onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return;
  let m = rect(e);
  drag = null;
  if (panning) return;
  if (m.w > 1 && m.h > 1) change([...masks, m]);
  else paint();
};
canvas.onpointercancel = () => {
  drag = null;
  paint();
};
function reset(name, initial = []) {
  version++;
  drag = null;
  zoom = 1;
  masks = initial;
  future = [];
  historyBack = initial.length ? [[]] : [];
  canvas.width = source.width;
  canvas.height = source.height;
  $("#filename").textContent = name;
  $("#report").textContent = "";
  update();
  fit();
}
function demo() {
  loading++;
  source.width = 1440;
  source.height = 800;
  let c = source.getContext("2d");
  function box(x, y, w, h, fill) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  }
  function text(t, x, y, size = 30, fill = "#1b2940", weight = 600) {
    c.fillStyle = fill;
    c.font = weight + " " + size + "px Arial";
    c.fillText(t, x, y);
  }
  box(0, 0, 1440, 800, "#fffdf9");
  box(0, 0, 1440, 133, "#182f4b");
  text("✈   Meridian Air", 58, 84, 46, "#ffffff");
  text("B O A R D I N G   P A S S", 1030, 79, 23, "#e6f0ff");
  box(0, 133, 1440, 275, "#ffdfbc");
  let g = c.createLinearGradient(0, 133, 0, 410);
  g.addColorStop(0, "#ffb186");
  g.addColorStop(1, "#ffead0");
  box(0, 133, 1440, 275, g);
  c.fillStyle = "#fff4cf";
  c.beginPath();
  c.arc(725, 298, 112, 0, Math.PI * 2);
  c.fill();
  for (let j = 0; j < 3; j++) {
    c.fillStyle = ["#fca575", "#f7805a", "#d84d3b"][j];
    c.beginPath();
    c.moveTo(0, 408);
    for (let x = 0; x <= 1440; x += 4)
      c.lineTo(
        x,
        343 +
          20 * j +
          Math.sin(x / 84 + j) * 12 +
          Math.cos(x / 57 + j * 3) * 9 +
          Math.sin(x / 24) * 3,
      );
    c.lineTo(1440, 408);
    c.fill();
  }
  text("SFO", 60, 271, 103);
  text("LIS", 1164, 271, 103);
  text("San Francisco", 66, 314, 28);
  text("Lisbon", 1170, 314, 28);
  c.strokeStyle = "#293952";
  c.lineWidth = 3;
  c.setLineDash([10, 13]);
  c.beginPath();
  c.moveTo(345, 283);
  c.quadraticCurveTo(725, 174, 1085, 283);
  c.stroke();
  text("✈", 679, 263, 88);
  function field(label, value, x, y) {
    text(label, x, y, 22, "#707889");
    text(value, x, y + 50, 35);
  }
  field("PASSENGER", "Taylor Morgan", 62, 484);
  field("FLIGHT", "MA 281", 575, 484);
  field("GATE", "B14", 866, 484);
  field("SEAT", "12A", 1190, 484);
  box(60, 575, 1315, 2, "#e8e4de");
  field("EMAIL", "taylor@example.com", 62, 651);
  field("PHONE", "+1 415 555 0136", 575, 651);
  field("BOOKING", "Y5NT28", 1110, 651);
  let masksDemo =
    location.hash === "#scan"
      ? []
      : [
          { x: 58, y: 500, w: 274, h: 44, mode: "solid", color: "#1a1c27" },
          { x: 58, y: 667, w: 373, h: 44, mode: "solid", color: "#1a1c27" },
          { x: 568, y: 663, w: 312, h: 49, mode: "pixel", strength: 14 },
        ];
  reset("Example · Boarding pass", masksDemo);
}
$("#demo").onclick = demo;
$("#open").onclick = () => $("#file").click();
async function load(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 30000000)
    return toast("Choose PNG, JPEG or WebP up to 30 MB");
  let id = ++loading;
  try {
    let img = await createImageBitmap(file);
    if (id !== loading) {
      img.close();
      return;
    }
    if (img.width * img.height > 20000000 || Math.max(img.width, img.height) > 12000) {
      img.close();
      return toast("Choose an image within 20 MP and 12,000 px per side");
    }
    source.width = img.width;
    source.height = img.height;
    source.getContext("2d").drawImage(img, 0, 0);
    img.close();
    reset(file.name);
  } catch {
    toast("Unable to open image");
  }
}
files(load);
document.onpaste = (e) => {
  if (e.clipboardData.files[0]) load(e.clipboardData.files[0]);
};
$("#save").onclick = () => {
  paint();
  canvas.toBlob((b) => download(b, "redacted.png"));
};
$("#copy").onclick = async () => {
  paint();
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ "image/png": new Promise((resolve) => canvas.toBlob(resolve)) }),
    ]);
    toast("Image copied");
  } catch {
    toast("Clipboard unavailable. Try Save PNG.");
  }
};
$("#scan").onclick = async () => {
  let id = version,
    worker,
    report = $("#report");
  if (scanning) return;
  scanning = true;
  $("#scan").disabled = true;
  report.textContent = "Loading local text recognition…";
  try {
    let url = (path) => new URL(path, location.href).href;
    worker = await Tesseract.createWorker("eng", 1, {
      workerPath: url("worker.min.js"),
      workerBlobURL: false,
      corePath: url("tesseract-core-lstm.js"),
      langPath: url(".").replace(/\/$/, ""),
      logger: (m) => {
        if (id === version && m.status === "recognizing text")
          report.textContent = "Scanning… " + Math.round(m.progress * 100) + "%";
      },
    });
    if (id !== version) return;
    let img = document.createElement("canvas"),
      k = Math.min(1, 2600 / Math.max(source.width, source.height));
    img.width = Math.round(source.width * k);
    img.height = Math.round(source.height * k);
    img.getContext("2d").drawImage(source, 0, 0, img.width, img.height);
    await worker.setParameters({ tessedit_pageseg_mode: "11" });
    let { data } = await worker.recognize(img, {}, { blocks: true });
    if (id !== version) return;
    let added = [];
    for (let block of data.blocks || [])
      for (let para of block.paragraphs)
        for (let line of para.lines) {
          let text = line.text.trim();
          if (!/@|\b[\w.+-]+\s*\(at\)\s*\w+|(?:\d[\s().+-]*){7,}/i.test(text)) continue;
          let { x0, y0, x1, y1 } = line.bbox,
            x = Math.max(0, Math.floor(x0 / k) - 9),
            y = Math.max(0, Math.floor(y0 / k) - 8),
            w = Math.min(canvas.width - x, Math.ceil(x1 / k) - x + 9),
            h = Math.min(canvas.height - y, Math.ceil(y1 / k) - y + 8);
          if (!masks.some((m) => m.auto && m.x === x && m.y === y))
            added.push({ x, y, w, h, mode: "solid", color: "#1a1c27", auto: true });
        }
    if (added.length) change([...masks, ...added]);
    report.textContent =
      (added.length ? added.length + " solid masks added." : "No new matches.") +
      " Review before sharing.";
  } catch {
    if (id === version) report.textContent = "Scan unavailable. Draw solid masks manually.";
  } finally {
    worker?.terminate();
    scanning = false;
    $("#scan").disabled = false;
  }
};
if (!("filter" in ctx)) {
  $("[data-mode=blur]").disabled = true;
  $("[data-mode=blur]").title = "Blur unavailable in this browser";
}
if (location.hash === "#pixel") mode = "pixel";
if (location.hash === "#blur" && "filter" in ctx) mode = "blur";
controls();
demo();
