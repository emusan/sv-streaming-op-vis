import { formatBits, type Slice, type ReorderedSlice, type StageResult, type DisplayFormat } from "./streaming";

const BOX_HEIGHT = 40;
const BOX_PADDING = 8;
const CURVE_GAP = 120; // vertical space for curves between input and output rows
const LABEL_HEIGHT = 20;
const SIDE_MARGIN = 40;
const TOP_MARGIN = 40;
const STAGE_GAP = 30; // extra vertical gap between stages

export interface CanvasTheme {
  text: string;
  textSecondary: string;
  textMuted: string;
  textFaint: string;
  boxStroke: string;
  resultBg: string;
}

export const LIGHT_THEME: CanvasTheme = {
  text: "#333",
  textSecondary: "#555",
  textMuted: "#888",
  textFaint: "#aaa",
  boxStroke: "#999",
  resultBg: "#e8dff5",
};

export const DARK_THEME: CanvasTheme = {
  text: "#ddd",
  textSecondary: "#bbb",
  textMuted: "#999",
  textFaint: "#777",
  boxStroke: "#666",
  resultBg: "#3a3060",
};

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
  label: string,
  format: DisplayFormat,
  theme: CanvasTheme
) {
  ctx.fillStyle = slice.color;
  ctx.strokeStyle = theme.boxStroke;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(layout.x, layout.y, layout.width, BOX_HEIGHT, 4);
  ctx.fill();
  ctx.stroke();

  const displayValue = formatBits(slice.bits, format);
  ctx.fillStyle = "#333"; // always dark text on pastel backgrounds
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(displayValue, layout.centerX, layout.centerY);

  ctx.fillStyle = theme.textMuted;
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

// Height of one stage's visualization block
function stageHeight(): number {
  // label + input boxes + label + curve gap + label + output boxes + label
  return LABEL_HEIGHT + BOX_HEIGHT + LABEL_HEIGHT + BOX_PADDING + CURVE_GAP + LABEL_HEIGHT + BOX_HEIGHT + LABEL_HEIGHT;
}

export function render(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  stageResults: StageResult[],
  format: DisplayFormat = "hex",
  theme: CanvasTheme = LIGHT_THEME
) {
  const dpr = window.devicePixelRatio || 1;
  const displayWidth = canvas.parentElement?.clientWidth || 700;

  // Calculate total canvas height
  const stageH = stageHeight();
  const totalHeight =
    TOP_MARGIN +
    stageResults.length * stageH +
    (stageResults.length - 1) * STAGE_GAP +
    80; // space for final result bar

  canvas.style.width = displayWidth + "px";
  canvas.style.height = totalHeight + "px";
  canvas.width = displayWidth * dpr;
  canvas.height = totalHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, displayWidth, totalHeight);

  let yOffset = TOP_MARGIN;

  stageResults.forEach((stage, stageIndex) => {
    const totalBits = stage.inputSlices.reduce((sum, s) => sum + s.bitWidth, 0);

    // Stage header
    ctx.fillStyle = theme.textSecondary;
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    if (stageIndex === 0) {
      ctx.fillText("input array", displayWidth / 2, yOffset);
    } else {
      ctx.fillText(`stage ${stageIndex} output / stage ${stageIndex + 1} input`, displayWidth / 2, yOffset);
    }

    // Input row
    const inputY = yOffset + LABEL_HEIGHT;
    const inputLayouts = layoutBoxes(stage.inputSlices, inputY, displayWidth, totalBits);

    stage.inputSlices.forEach((slice, i) => {
      drawBox(ctx, inputLayouts[i], slice, `[${slice.index}]`, format, theme);
    });

    // Slice index label
    ctx.fillStyle = theme.textFaint;
    ctx.font = "11px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(
      "slice index",
      SIDE_MARGIN,
      inputY + BOX_HEIGHT + LABEL_HEIGHT + BOX_PADDING + 8
    );

    // Output row
    const outputY = inputY + BOX_HEIGHT + LABEL_HEIGHT + BOX_PADDING + CURVE_GAP;
    const outputLayouts = layoutBoxes(stage.reordered, outputY, displayWidth, totalBits);

    // Original index labels above output boxes
    ctx.fillStyle = theme.textFaint;
    ctx.font = "11px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(
      "original slice index",
      SIDE_MARGIN,
      outputY - BOX_PADDING - LABEL_HEIGHT
    );

    stage.reordered.forEach((slice, i) => {
      ctx.fillStyle = theme.textFaint;
      ctx.font = "12px monospace";
      ctx.textAlign = "center";
      ctx.fillText(
        `[${slice.originalIndex}]`,
        outputLayouts[i].centerX,
        outputY - BOX_PADDING
      );
    });

    stage.reordered.forEach((slice, i) => {
      const bitLabel = `[${slice.bitRange[0]}:${slice.bitRange[1]}]`;
      drawBox(ctx, outputLayouts[i], slice, bitLabel, format, theme);
    });

    // Curved connection lines
    stage.inputSlices.forEach((slice) => {
      const fromLayout = inputLayouts[slice.index];
      const reorderedEntry = stage.reordered.find((r) => r.originalIndex === slice.index)!;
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

    yOffset = outputY + BOX_HEIGHT + LABEL_HEIGHT + BOX_PADDING + STAGE_GAP;
  });

  // Final result bar
  const lastStage = stageResults[stageResults.length - 1];
  const resultY = yOffset;

  ctx.fillStyle = theme.textSecondary;
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("resulting value", SIDE_MARGIN, resultY - 8);

  ctx.fillStyle = theme.resultBg;
  ctx.beginPath();
  ctx.roundRect(SIDE_MARGIN, resultY, displayWidth - 2 * SIDE_MARGIN, 36, 4);
  ctx.fill();

  const allOutputBits = lastStage.reordered.map((s) => s.bits).join("");
  const resultDisplay = formatBits(allOutputBits, format);
  ctx.fillStyle = theme.text;
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "center";
  ctx.fillText(resultDisplay, displayWidth / 2, resultY + 18);

  ctx.fillStyle = theme.textFaint;
  ctx.font = "11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("value", displayWidth / 2, resultY + 36 + 16);
}
