export interface Slice {
  index: number;
  bits: string;
  hexValue: string;
  bitWidth: number;
  color: string;
}

export interface ReorderedSlice extends Slice {
  originalIndex: number;
  newIndex: number;
  bitRange: [number, number]; // [hi, lo] in output value
}

export interface Stage {
  direction: "<<" | ">>";
  sliceSize: number;
}

export interface StageResult {
  inputSlices: Slice[];
  reordered: ReorderedSlice[];
  inputHex: string;
  outputHex: string;
}

const PALETTE = [
  "#f4c2c2", // pink
  "#b5ead7", // mint
  "#ffdac1", // peach
  "#c7ceea", // lavender
  "#ffffb5", // yellow
  "#e2f0cb", // light green
  "#d4a5a5", // dusty rose
  "#a8d8ea", // sky blue
];

function bitsToHex(bits: string): string {
  const value = parseInt(bits, 2);
  const hexDigits = Math.ceil(bits.length / 4);
  return "0x" + value.toString(16).toUpperCase().padStart(hexDigits, "0");
}

export type DisplayFormat = "hex" | "bin";

export function hexToBits(hex: string): string {
  let bits = "";
  for (const ch of hex) {
    bits += parseInt(ch, 16).toString(2).padStart(4, "0");
  }
  return bits;
}

export function bitsToHexStr(bits: string): string {
  const value = BigInt("0b" + (bits || "0"));
  const hexDigits = Math.ceil(bits.length / 4);
  return "0x" + value.toString(16).toUpperCase().padStart(hexDigits, "0");
}

export function formatBits(bits: string, format: DisplayFormat): string {
  if (format === "bin") {
    return "0b" + bits;
  }
  return bitsToHexStr(bits);
}

export function computeSlices(hexInput: string, sliceSize: number): Slice[] {
  const bits = hexToBits(hexInput);
  const totalBits = bits.length;
  const slices: Slice[] = [];

  let pos = 0;
  let index = 0;

  // First slice may be narrower if not evenly divisible
  const firstSliceWidth = totalBits % sliceSize || sliceSize;

  while (pos < totalBits) {
    const width = index === 0 ? firstSliceWidth : sliceSize;
    const sliceBits = bits.slice(pos, pos + width);
    slices.push({
      index,
      bits: sliceBits,
      hexValue: bitsToHex(sliceBits),
      bitWidth: width,
      color: PALETTE[index % PALETTE.length],
    });
    pos += width;
    index++;
  }

  return slices;
}

export function reorderSlices(
  slices: Slice[],
  _direction: "<<" | ">>"
): ReorderedSlice[] {
  // Both directions reverse the slice order — the difference is
  // conceptual (MSB-first vs LSB-first), but the mechanical operation
  // on the bit vector is the same: reverse the slices.
  const reversed = [...slices].reverse();

  let bitPos = 0;
  const totalBits = slices.reduce((sum, s) => sum + s.bitWidth, 0);

  return reversed.map((slice, newIndex) => {
    const hi = totalBits - 1 - bitPos;
    const lo = totalBits - bitPos - slice.bitWidth;
    bitPos += slice.bitWidth;
    return {
      ...slice,
      originalIndex: slice.index,
      newIndex,
      bitRange: [hi, lo],
    };
  });
}

export function computeResult(reordered: ReorderedSlice[]): string {
  const allBits = reordered.map((s) => s.bits).join("");
  const value = BigInt("0b" + allBits);
  const hexDigits = Math.ceil(allBits.length / 4);
  return "0x" + value.toString(16).toUpperCase().padStart(hexDigits, "0");
}

export function computePipeline(
  inputHex: string,
  stages: Stage[]
): StageResult[] {
  const results: StageResult[] = [];
  let currentHex = inputHex;

  for (const stage of stages) {
    const slices = computeSlices(currentHex, stage.sliceSize);
    const reordered = reorderSlices(slices, stage.direction);
    const outputHex = computeResult(reordered);

    results.push({
      inputSlices: slices,
      reordered,
      inputHex: currentHex,
      outputHex,
    });

    // Strip "0x" prefix for next stage input
    currentHex = outputHex.slice(2);
  }

  return results;
}
