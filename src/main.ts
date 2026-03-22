import { computePipeline, hexToBits, bitsToHexStr, type Stage, type DisplayFormat } from "./streaming";
import { render, LIGHT_THEME, DARK_THEME, type CanvasTheme } from "./renderer";
import "./style.css";

const dataInputEl = document.getElementById("data-input-field") as HTMLInputElement;
const inputLabelEl = document.getElementById("input-label") as HTMLElement;
const inputPrefixEl = document.getElementById("input-prefix") as HTMLElement;
const expressionEl = document.getElementById("expression") as HTMLElement;
const resultValueEl = document.getElementById("result-value") as HTMLElement;
const canvas = document.getElementById("canvas") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const stagesListEl = document.getElementById("stages-list") as HTMLElement;
const addStageBtn = document.getElementById("add-stage") as HTMLButtonElement;
const formatRadios = document.querySelectorAll<HTMLInputElement>('input[name="format"]');
const themeToggleBtn = document.getElementById("theme-toggle") as HTMLButtonElement;

let displayFormat: DisplayFormat = "hex";

// Theme management
type ThemeMode = "light" | "dark";

function getSystemTheme(): ThemeMode {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getEffectiveTheme(): ThemeMode {
  const stored = localStorage.getItem("theme");
  if (stored === "light" || stored === "dark") return stored;
  return getSystemTheme();
}

function applyTheme(theme: ThemeMode) {
  document.documentElement.setAttribute("data-theme", theme);
  themeToggleBtn.textContent = theme === "dark" ? "\u2600\ufe0f" : "\u{1f319}";
  themeToggleBtn.title = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
}

function getCanvasTheme(): CanvasTheme {
  return getEffectiveTheme() === "dark" ? DARK_THEME : LIGHT_THEME;
}

// Initialize theme
applyTheme(getEffectiveTheme());

themeToggleBtn.addEventListener("click", () => {
  const current = getEffectiveTheme();
  const next: ThemeMode = current === "dark" ? "light" : "dark";
  localStorage.setItem("theme", next);
  applyTheme(next);
  update();
});

// Follow system changes if no user override
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (!localStorage.getItem("theme")) {
    applyTheme(getSystemTheme());
    update();
  }
});

// Stage management

interface StageControl {
  id: number;
  element: HTMLElement;
  directionEl: HTMLSelectElement;
  sliceSizeEl: HTMLInputElement;
}

let nextStageId = 0;
const stageControls: StageControl[] = [];

function createStageControl(
  direction: "<<" | ">>" = "<<",
  sliceSize: number = 8
): StageControl {
  const id = nextStageId++;
  const div = document.createElement("div");
  div.className = "stage-row";
  div.dataset.stageId = String(id);

  const label = document.createElement("span");
  label.className = "stage-label";
  div.appendChild(label);

  const dirSelect = document.createElement("select");
  dirSelect.innerHTML = `
    <option value="<<">&lt;&lt; (left-to-right)</option>
    <option value=">>">&gt;&gt; (right-to-left)</option>
  `;
  dirSelect.value = direction;
  dirSelect.addEventListener("change", update);

  const sizeInput = document.createElement("input");
  sizeInput.type = "number";
  sizeInput.min = "1";
  sizeInput.max = "64";
  sizeInput.value = String(sliceSize);
  sizeInput.addEventListener("input", update);

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "remove-stage";
  removeBtn.textContent = "\u00d7";
  removeBtn.addEventListener("click", () => removeStage(id));

  const dirLabel = document.createElement("label");
  dirLabel.textContent = "Direction: ";
  dirLabel.appendChild(dirSelect);

  const sizeLabel = document.createElement("label");
  sizeLabel.textContent = "Slice size: ";
  sizeLabel.appendChild(sizeInput);

  div.appendChild(dirLabel);
  div.appendChild(sizeLabel);
  div.appendChild(removeBtn);

  const control: StageControl = {
    id,
    element: div,
    directionEl: dirSelect,
    sliceSizeEl: sizeInput,
  };

  stageControls.push(control);
  stagesListEl.appendChild(div);
  renumberStages();
  return control;
}

function removeStage(id: number) {
  if (stageControls.length <= 1) return;
  const idx = stageControls.findIndex((s) => s.id === id);
  if (idx === -1) return;
  stageControls[idx].element.remove();
  stageControls.splice(idx, 1);
  renumberStages();
  update();
}

function renumberStages() {
  stageControls.forEach((sc, i) => {
    const label = sc.element.querySelector(".stage-label") as HTMLElement;
    label.textContent = `Stage ${i + 1}`;
  });
  stageControls.forEach((sc) => {
    const btn = sc.element.querySelector(".remove-stage") as HTMLButtonElement;
    btn.style.display = stageControls.length <= 1 ? "none" : "";
  });
}

function getStages(): Stage[] {
  return stageControls.map((sc) => ({
    direction: sc.directionEl.value as "<<" | ">>",
    sliceSize: Math.max(1, Math.min(64, parseInt(sc.sliceSizeEl.value) || 8)),
  }));
}

function getInputHex(): string {
  const raw = dataInputEl.value;
  if (displayFormat === "bin") {
    const bits = raw.replace(/[^01]/g, "").slice(0, 64);
    if (!bits) return "";
    // Pad to multiple of 4 for hex conversion
    const padded = bits.padStart(Math.ceil(bits.length / 4) * 4, "0");
    return bitsToHexStr(padded).slice(2); // strip "0x"
  }
  return raw.replace(/[^0-9a-fA-F]/g, "").slice(0, 16);
}

function updateInputField() {
  if (displayFormat === "hex") {
    inputLabelEl.childNodes[0].textContent = "Input data (hex): ";
    inputPrefixEl.textContent = "0x";
    dataInputEl.maxLength = 16;
    dataInputEl.placeholder = "up to 16 hex characters";
    dataInputEl.classList.add("hex-mode");
  } else {
    inputLabelEl.childNodes[0].textContent = "Input data (bin): ";
    inputPrefixEl.textContent = "0b";
    dataInputEl.maxLength = 64;
    dataInputEl.placeholder = "up to 64 binary digits";
    dataInputEl.classList.remove("hex-mode");
  }
}

function convertInputValue(from: DisplayFormat, to: DisplayFormat) {
  const raw = dataInputEl.value;
  if (from === "hex" && to === "bin") {
    const hex = raw.replace(/[^0-9a-fA-F]/g, "");
    if (!hex) return;
    dataInputEl.value = hexToBits(hex);
  } else if (from === "bin" && to === "hex") {
    const bits = raw.replace(/[^01]/g, "");
    if (!bits) return;
    const padded = bits.padStart(Math.ceil(bits.length / 4) * 4, "0");
    dataInputEl.value = bitsToHexStr(padded).slice(2); // strip "0x"
  }
}

function formatResultValue(hex: string): string {
  if (displayFormat === "bin") {
    const bits = hexToBits(hex.slice(2)); // strip "0x"
    return "0b" + bits;
  }
  return hex;
}

function buildExpression(stages: Stage[]): string {
  let expr = "array";
  for (const stage of stages) {
    expr = `{${stage.direction} ${stage.sliceSize} {${expr}}}`;
  }
  return expr;
}

function update() {
  const hex = getInputHex();
  const stages = getStages();

  expressionEl.textContent = buildExpression(stages);

  if (!hex) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    resultValueEl.textContent = "";
    return;
  }

  const results = computePipeline(hex, stages);
  render(ctx, canvas, results, displayFormat, getCanvasTheme());

  const finalResult = results[results.length - 1].outputHex;
  resultValueEl.textContent = formatResultValue(finalResult);
}

formatRadios.forEach((radio) => {
  radio.addEventListener("change", () => {
    const oldFormat = displayFormat;
    displayFormat = radio.value as DisplayFormat;
    convertInputValue(oldFormat, displayFormat);
    updateInputField();
    update();
  });
});

addStageBtn.addEventListener("click", () => {
  createStageControl();
  update();
});
dataInputEl.addEventListener("input", update);
window.addEventListener("resize", update);

// Initialize with one stage
createStageControl("<<", 8);
update();
