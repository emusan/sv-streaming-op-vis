import { computePipeline, type Stage } from "./streaming";
import { render } from "./renderer";
import "./style.css";

const hexInputEl = document.getElementById("hex-input") as HTMLInputElement;
const expressionEl = document.getElementById("expression") as HTMLElement;
const resultValueEl = document.getElementById("result-value") as HTMLElement;
const canvas = document.getElementById("canvas") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const stagesListEl = document.getElementById("stages-list") as HTMLElement;
const addStageBtn = document.getElementById("add-stage") as HTMLButtonElement;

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
  if (stageControls.length <= 1) return; // keep at least one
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
  // Hide remove button if only one stage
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

function sanitizeHex(raw: string): string {
  return raw.replace(/[^0-9a-fA-F]/g, "").slice(0, 16);
}

function buildExpression(stages: Stage[]): string {
  // Nest stages: outermost is last stage applied
  // {>> 4 {<< 8 {array}}}
  let expr = "array";
  for (const stage of stages) {
    expr = `{${stage.direction} ${stage.sliceSize} {${expr}}}`;
  }
  return expr;
}

function update() {
  const hex = sanitizeHex(hexInputEl.value);
  const stages = getStages();

  expressionEl.textContent = buildExpression(stages);

  if (!hex) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    resultValueEl.textContent = "";
    return;
  }

  const results = computePipeline(hex, stages);
  render(ctx, canvas, results);

  const finalResult = results[results.length - 1].outputHex;
  resultValueEl.textContent = finalResult;
}

addStageBtn.addEventListener("click", () => {
  createStageControl();
  update();
});
hexInputEl.addEventListener("input", update);
window.addEventListener("resize", update);

// Initialize with one stage
createStageControl("<<", 8);
update();
