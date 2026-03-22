import { describe, it, expect } from "vitest";
import {
  hexToBits,
  bitsToHexStr,
  formatBits,
  computeSlices,
  reorderSlices,
  computeResult,
  computePipeline,
} from "./streaming";

describe("hexToBits", () => {
  it("converts single hex digit", () => {
    expect(hexToBits("F")).toBe("1111");
    expect(hexToBits("0")).toBe("0000");
    expect(hexToBits("A")).toBe("1010");
  });

  it("converts multi-digit hex", () => {
    expect(hexToBits("FF")).toBe("11111111");
    expect(hexToBits("8C")).toBe("10001100");
  });

  it("pads each digit to 4 bits", () => {
    expect(hexToBits("01")).toBe("00000001");
  });
});

describe("bitsToHexStr", () => {
  it("converts binary to hex string", () => {
    expect(bitsToHexStr("11111111")).toBe("0xFF");
    expect(bitsToHexStr("10001100")).toBe("0x8C");
  });

  it("handles empty string", () => {
    expect(bitsToHexStr("")).toBe("0x0");
  });

  it("pads with leading zeros", () => {
    expect(bitsToHexStr("00000001")).toBe("0x01");
  });
});

describe("formatBits", () => {
  it("formats as hex", () => {
    expect(formatBits("11111111", "hex")).toBe("0xFF");
  });

  it("formats as binary", () => {
    expect(formatBits("11111111", "bin")).toBe("0b11111111");
  });
});

describe("computeSlices", () => {
  it("splits 32-bit value into 4 byte-sized slices", () => {
    const slices = computeSlices("8C00A4FF", 8);
    expect(slices).toHaveLength(4);
    expect(slices.map((s) => s.hexValue)).toEqual(["0x8C", "0x00", "0xA4", "0xFF"]);
    expect(slices.every((s) => s.bitWidth === 8)).toBe(true);
  });

  it("handles uneven slice sizes with narrower first slice", () => {
    // 16 bits / 6-bit slices = 4+6+6
    const slices = computeSlices("ABCD", 6);
    expect(slices).toHaveLength(3);
    expect(slices[0].bitWidth).toBe(4); // narrower first slice
    expect(slices[1].bitWidth).toBe(6);
    expect(slices[2].bitWidth).toBe(6);
  });

  it("handles slice size equal to total width", () => {
    const slices = computeSlices("FF", 8);
    expect(slices).toHaveLength(1);
    expect(slices[0].bits).toBe("11111111");
  });

  it("handles 1-bit slices", () => {
    const slices = computeSlices("F", 1);
    expect(slices).toHaveLength(4);
    expect(slices.map((s) => s.bits)).toEqual(["1", "1", "1", "1"]);
  });

  it("assigns colors from palette", () => {
    const slices = computeSlices("8C00A4FF", 8);
    expect(slices[0].color).not.toBe(slices[1].color);
  });

  it("assigns sequential indices", () => {
    const slices = computeSlices("8C00A4FF", 8);
    expect(slices.map((s) => s.index)).toEqual([0, 1, 2, 3]);
  });
});

describe("reorderSlices", () => {
  it("<< reverses slice order", () => {
    const slices = computeSlices("8C00A4FF", 8);
    const reordered = reorderSlices(slices, "<<");
    expect(reordered.map((r) => r.originalIndex)).toEqual([3, 2, 1, 0]);
  });

  it(">> preserves slice order", () => {
    const slices = computeSlices("8C00A4FF", 8);
    const reordered = reorderSlices(slices, ">>");
    expect(reordered.map((r) => r.originalIndex)).toEqual([0, 1, 2, 3]);
  });

  it("assigns correct bit ranges", () => {
    const slices = computeSlices("8C00A4FF", 8);
    const reordered = reorderSlices(slices, "<<");
    expect(reordered[0].bitRange).toEqual([31, 24]);
    expect(reordered[1].bitRange).toEqual([23, 16]);
    expect(reordered[2].bitRange).toEqual([15, 8]);
    expect(reordered[3].bitRange).toEqual([7, 0]);
  });

  it("assigns newIndex sequentially", () => {
    const slices = computeSlices("8C00A4FF", 8);
    const reordered = reorderSlices(slices, "<<");
    expect(reordered.map((r) => r.newIndex)).toEqual([0, 1, 2, 3]);
  });
});

describe("computeResult", () => {
  it("produces reversed hex for << with byte slices", () => {
    const slices = computeSlices("8C00A4FF", 8);
    const reordered = reorderSlices(slices, "<<");
    expect(computeResult(reordered)).toBe("0xFFA4008C");
  });

  it("produces same hex for >> (no change)", () => {
    const slices = computeSlices("8C00A4FF", 8);
    const reordered = reorderSlices(slices, ">>");
    expect(computeResult(reordered)).toBe("0x8C00A4FF");
  });
});

describe("computePipeline", () => {
  it("single stage matches direct computation", () => {
    const results = computePipeline("8C00A4FF", [{ direction: "<<", sliceSize: 8 }]);
    expect(results).toHaveLength(1);
    expect(results[0].outputHex).toBe("0xFFA4008C");
  });

  it("chains stages, feeding output to next input", () => {
    const results = computePipeline("8C00A4FF", [
      { direction: "<<", sliceSize: 8 },
      { direction: "<<", sliceSize: 8 },
    ]);
    expect(results).toHaveLength(2);
    // Reversing twice should return to original
    expect(results[1].outputHex).toBe("0x8C00A4FF");
  });

  it("double << reversal is identity for any even slice size", () => {
    const results = computePipeline("AABBCCDD", [
      { direction: "<<", sliceSize: 16 },
      { direction: "<<", sliceSize: 16 },
    ]);
    expect(results[1].outputHex).toBe("0xAABBCCDD");
  });

  it(">> never changes the value regardless of slice size", () => {
    const sizes = [1, 2, 4, 8, 16, 32];
    for (const sliceSize of sizes) {
      const results = computePipeline("DEADBEEF", [{ direction: ">>", sliceSize }]);
      expect(results[0].outputHex).toBe("0xDEADBEEF");
    }
  });

  it("mixed direction stages", () => {
    // << with 16-bit slices on 32 bits: swap two 16-bit halves
    // then >> doesn't change anything
    const results = computePipeline("AABB1122", [
      { direction: "<<", sliceSize: 16 },
      { direction: ">>", sliceSize: 8 },
    ]);
    expect(results[0].outputHex).toBe("0x1122AABB");
    expect(results[1].outputHex).toBe("0x1122AABB");
  });

  it("records correct inputHex for each stage", () => {
    const results = computePipeline("8C00A4FF", [
      { direction: "<<", sliceSize: 8 },
      { direction: "<<", sliceSize: 16 },
    ]);
    expect(results[0].inputHex).toBe("8C00A4FF");
    expect(results[1].inputHex).toBe("FFA4008C");
  });
});
