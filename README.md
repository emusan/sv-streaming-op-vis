# SystemVerilog Streaming Operator Visualizer

An interactive web tool that visualizes how the SystemVerilog streaming (bit-packing) operator rearranges data. Enter a hex or binary value, choose a slice size and direction, and see exactly how each slice moves from its original position to its new one.

**[Try it live](https://emusan.github.io/sv-streaming-op-vis/)**

## Features

- **Hex and binary display modes** with automatic conversion between formats
- **Multiple streaming stages** that can be chained in series, with each stage feeding its output to the next
- **Real-time visualization** on HTML5 Canvas showing colored slices, curved connection lines, bit-range annotations, and the resulting value
- **Dark mode** that defaults from system preferences with a manual override
- **Collapsible reference sections** explaining the streaming operator and how to use the tool

## Background

The SystemVerilog streaming operator (`{<< slice_size {expr}}` / `{>> slice_size {expr}}`) is a powerful but often confusing language feature used for byte-swapping, endianness conversion, and general bit rearrangement. This tool aims to make its behavior intuitive by showing the transformation visually.

## Tech Stack

- **TypeScript** with no framework (vanilla DOM APIs)
- **Vite** for development and production builds
- **HTML5 Canvas** for the slice rearrangement visualization
- **Vitest** for unit testing
- **GitHub Pages** for hosting via GitHub Actions

## Development

```bash
npm install          # install dependencies
npm run dev          # start dev server with hot reload
npm run build        # production build to dist/
npm test             # run unit tests
npm run test:watch   # run tests in watch mode
```

## Built with Claude

This project was built as an experiment in collaborative coding with [Claude Code](https://docs.anthropic.com/en/docs/claude-code). The architecture, implementation, tests, and deployment configuration were developed through an iterative conversation — from initial scaffolding through feature additions, bug fixes, and refinements.
