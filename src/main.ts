import { computeSlices, reorderSlices, computeResult } from "./streaming";
import { render } from "./renderer";
import "./style.css";

const directionEl = document.getElementById("direction") as HTMLSelectElement;
const sliceSizeEl = document.getElementById("slice-size") as HTMLInputElement;
const hexInputEl = document.getElementById("hex-input") as HTMLInputElement;
const expressionEl = document.getElementById("expression") as HTMLElement;
const resultValueEl = document.getElementById("result-value") as HTMLElement;
const canvas = document.getElementById("canvas") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

function sanitizeHex(raw: string): string {
  return raw.replace(/[^0-9a-fA-F]/g, "").slice(0, 16);
}

function update() {
  const direction = directionEl.value as "<<" | ">>";
  const sliceSize = Math.max(1, Math.min(64, parseInt(sliceSizeEl.value) || 8));
  const hex = sanitizeHex(hexInputEl.value);

  // Update expression display
  expressionEl.textContent = `{${direction} ${sliceSize} {array}}`;

  if (!hex) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    resultValueEl.textContent = "";
    return;
  }

  const slices = computeSlices(hex, sliceSize);
  const reordered = reorderSlices(slices, direction);
  const result = computeResult(reordered);

  render(ctx, canvas, slices, reordered, result);
  resultValueEl.textContent = result;
}

directionEl.addEventListener("change", update);
sliceSizeEl.addEventListener("input", update);
hexInputEl.addEventListener("input", update);
window.addEventListener("resize", update);

update();
