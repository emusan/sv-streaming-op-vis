# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A web-based visualization tool for the SystemVerilog streaming (bit packing) operator. Users select a stream direction (left `<<` or right `>>`), enter a slice size, and provide hex input data. The tool visualizes how the streaming operator rearranges data slices and displays the resulting output value. See `example_mockup/Screenshot.png` for the target visualization style.

## Tech Stack

- **Language:** TypeScript
- **Build tool:** Vite
- **Rendering:** HTML/CSS for layout and controls; HTML5 Canvas for the bit-rearrangement visualization (curved connection lines between source and destination positions)
- **No framework** — vanilla TypeScript with DOM APIs

## Build & Dev Commands

```bash
npm install          # install dependencies
npm run dev          # start Vite dev server with hot reload
npm run build        # production build to dist/
npm run preview      # preview production build locally
```

## Architecture

The app is a single-page tool with three sections stacked vertically:

1. **Controls** (top) — direction toggle (left/right) and slice size input. Displays the operator expression applied to a variable named `array`.
2. **Data input** — hex value entry (up to 16 hex characters = 64 bits).
3. **Visualization** (canvas) — shows input array broken into slices, colored curved lines mapping source to destination positions, reordered slices with original index labels, and bit-range annotations. Modeled after the layout in `example_mockup/Screenshot.png`.
4. **Result** (bottom) — the final hex value after applying the streaming operator.

### SystemVerilog Streaming Operator Logic

- **Left-to-right (`<<`):** Reorders slices from MSB-first to LSB-first (reverses slice order).
- **Right-to-left (`>>`):** Reorders slices from LSB-first to MSB-first (reverses slice order in the opposite direction).
- The slice size determines the granularity of reordering (e.g., slice_size=8 reorders bytes).
- If the total bit width is not evenly divisible by the slice size, the leftmost (most significant) slice is narrower.

### Future Directions

- Support chaining multiple streaming operators in series.
- Support different input data types beyond raw hex (e.g., structs, arrays with explicit element widths).
