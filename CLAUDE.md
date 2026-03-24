# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A web-based visualization tool for the SystemVerilog streaming (bit packing) operator. Users select a stream direction (left `<<` or right `>>`), enter a slice size, and provide hex or binary input data. Multiple streaming stages can be chained in series. The tool visualizes how the streaming operator rearranges data slices and displays the resulting output value. See `example_mockup/Screenshot.png` for the target visualization style.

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
npm test             # run unit tests (vitest)
npm run test:watch   # run tests in watch mode
```

## Architecture

The app is a single-page tool with three sections stacked vertically:

1. **Header** — title and dark/light theme toggle (defaults from system `prefers-color-scheme`, user override persisted to `localStorage`).
2. **Info** — intro text, collapsible "How it works" reference and "How to use" guide.
3. **Display format** — hex/binary radio toggle that controls input parsing, slice labels, and result display across the whole page.
4. **Data input** — hex or binary value entry (up to 16 hex characters or 64 binary digits = 64 bits).
5. **Streaming stages** — one or more stages, each with direction toggle (left/right) and slice size input. Stages can be added/removed dynamically. Displays the nested operator expression.
6. **Visualization** (canvas) — for each stage, shows input array broken into slices, colored curved lines mapping source to destination positions, reordered slices with original index labels, and bit-range annotations. Modeled after the layout in `example_mockup/Screenshot.png`.
7. **Result** (bottom) — the final hex/binary value after applying all streaming stages.

### SystemVerilog Streaming Operator Logic

- **Left-to-right (`<<`):** Reorders slices from MSB-first to LSB-first (reverses slice order).
- **Right-to-left (`>>`):** Preserves the natural slice order (output equals input regardless of slice size).
- The slice size determines the granularity of reordering (e.g., slice_size=8 reorders bytes).
- If the total bit width is not evenly divisible by the slice size, the leftmost (most significant) slice is narrower.

### Future Directions

- Support different input data types beyond raw hex/binary (e.g., structs, arrays with explicit element widths).
