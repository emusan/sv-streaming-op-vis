import type { Slice, ReorderedSlice } from "./streaming";

const BOX_HEIGHT = 40;
const BOX_PADDING = 8;
const ROW_GAP = 140; // vertical space between input and output rows (for curves)
const LABEL_HEIGHT = 20;
const SIDE_MARGIN = 40;
const TOP_MARGIN = 50;

interface BoxLayout {
  x: number;
  y: number;
  width: number;
  centerX: number;
  centerY: number;
}

function getBoxWidth(slice: Slice, totalBits: number, availableWidth: number): number {
  return Math.max(60, (slice.bitWidth / totalBits) * availableWidth);
}

function layoutBoxes(
  slices: (Slice | ReorderedSlice)[],
  y: number,
  canvasWidth: number,
  totalBits: number
): BoxLayout[] {
  const availableWidth = canvasWidth - 2 * SIDE_MARGIN;
  const totalBoxWidth = slices.reduce(
    (sum, s) => sum + getBoxWidth(s, totalBits, availableWidth),
    0
  );
  const gap = slices.length > 1
    ? (availableWidth - totalBoxWidth) / (slices.length - 1)
    : 0;

  let x = SIDE_MARGIN;
  return slices.map((s) => {
    const w = getBoxWidth(s, totalBits, availableWidth);
    const layout: BoxLayout = {
      x,
      y,
      width: w,
      centerX: x + w / 2,
      centerY: y + BOX_HEIGHT / 2,
    };
    x += w + gap;
    return layout;
  });
}

function drawBox(
  ctx: CanvasRenderingContext2D,
  layout: BoxLayout,
  slice: Slice,
  label: string
) {
  // Box fill
  ctx.fillStyle = slice.color;
  ctx.strokeStyle = "#999";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(layout.x, layout.y, layout.width, BOX_HEIGHT, 4);
  ctx.fill();
  ctx.stroke();

  // Hex value inside box
  ctx.fillStyle = "#333";
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(slice.hexValue, layout.centerX, layout.centerY);

  // Label below box
  ctx.fillStyle = "#888";
  ctx.font = "12px monospace";
  ctx.fillText(label, layout.centerX, layout.y + BOX_HEIGHT + LABEL_HEIGHT / 2 + BOX_PADDING);
}

function drawCurve(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  color: string
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);

  const cpOffset = (toY - fromY) * 0.4;
  ctx.bezierCurveTo(
    fromX, fromY + cpOffset,
    toX, toY - cpOffset,
    toX, toY
  );

  ctx.stroke();
  ctx.globalAlpha = 1.0;
}

export function render(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  slices: Slice[],
  reordered: ReorderedSlice[],
  result: string
) {
  const dpr = window.devicePixelRatio || 1;
  const totalBits = slices.reduce((sum, s) => sum + s.bitWidth, 0);

  // Size canvas
  const displayWidth = canvas.parentElement?.clientWidth || 700;
  const displayHeight = TOP_MARGIN + LABEL_HEIGHT + BOX_HEIGHT + LABEL_HEIGHT + ROW_GAP + LABEL_HEIGHT + BOX_HEIGHT + LABEL_HEIGHT + 80;
  canvas.style.width = displayWidth + "px";
  canvas.style.height = displayHeight + "px";
  canvas.width = displayWidth * dpr;
  canvas.height = displayHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Clear
  ctx.clearRect(0, 0, displayWidth, displayHeight);

  // Input row
  const inputY = TOP_MARGIN + LABEL_HEIGHT;
  const inputLayouts = layoutBoxes(slices, inputY, displayWidth, totalBits);

  // "input array" title
  ctx.fillStyle = "#555";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("input array", displayWidth / 2, TOP_MARGIN);

  slices.forEach((slice, i) => {
    drawBox(ctx, inputLayouts[i], slice, `array[${slice.index}]`);
  });

  // "byte index in input array" label
  ctx.fillStyle = "#aaa";
  ctx.font = "11px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(
    "byte index in input array",
    SIDE_MARGIN,
    inputY + BOX_HEIGHT + LABEL_HEIGHT + BOX_PADDING + 8
  );

  // Output row
  const outputY = inputY + BOX_HEIGHT + LABEL_HEIGHT + BOX_PADDING + ROW_GAP;
  const outputLayouts = layoutBoxes(reordered, outputY, displayWidth, totalBits);

  // Original index labels above output boxes
  reordered.forEach((slice, i) => {
    ctx.fillStyle = "#aaa";
    ctx.font = "12px monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      `array[${slice.originalIndex}]`,
      outputLayouts[i].centerX,
      outputY - BOX_PADDING
    );
  });

  // "initial byte index in input array" label
  ctx.fillStyle = "#aaa";
  ctx.font = "11px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(
    "initial byte index in input array",
    SIDE_MARGIN,
    outputY - BOX_PADDING - LABEL_HEIGHT
  );

  reordered.forEach((slice, i) => {
    const bitLabel = `value[${slice.bitRange[0]}:${slice.bitRange[1]}]`;
    drawBox(ctx, outputLayouts[i], slice, bitLabel);
  });

  // Curved connection lines
  slices.forEach((slice) => {
    const fromLayout = inputLayouts[slice.index];
    const reorderedEntry = reordered.find((r) => r.originalIndex === slice.index)!;
    const toLayout = outputLayouts[reorderedEntry.newIndex];

    drawCurve(
      ctx,
      fromLayout.centerX,
      fromLayout.y + BOX_HEIGHT,
      toLayout.centerX,
      toLayout.y,
      slice.color
    );
  });

  // Result bar
  const resultY = outputY + BOX_HEIGHT + LABEL_HEIGHT + BOX_PADDING + 20;

  ctx.fillStyle = "#e8dff5";
  ctx.beginPath();
  ctx.roundRect(SIDE_MARGIN, resultY, displayWidth - 2 * SIDE_MARGIN, 36, 4);
  ctx.fill();

  ctx.fillStyle = "#333";
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "center";
  ctx.fillText(result, displayWidth / 2, resultY + 18);

  // "resulting value" label
  ctx.fillStyle = "#555";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("resulting value", SIDE_MARGIN, resultY - 8);

  // "value" label below result
  ctx.fillStyle = "#aaa";
  ctx.font = "11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("value", displayWidth / 2, resultY + 36 + 16);
}
