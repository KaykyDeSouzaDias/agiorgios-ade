# 0001: Stack — Tauri 2, React, TypeScript, Tailwind, shadcn/ui, Zustand

Status: Accepted
Date: 2026-12-01

## Context

The app is a lightweight, Windows-first terminal multiplexer. It needs real PTYs, low memory with
many terminals, and a fast UI. The maintainer wants shadcn/ui and Tailwind.

## Decision

- **Tauri 2** (Rust + WebView2) instead of Electron: smaller footprint, OS work in Rust.
- **React + TypeScript (strict)** for the UI, **Zustand** for state (one slice per context), **Tailwind + shadcn/ui** for styling.
- **xterm.js** renders terminals; **`portable-pty`** provides PTY/ConPTY in Rust.
- **pnpm** and **Vite**.

## Consequences

- shadcn/ui is React-first, which settled React over other frameworks.
- Memory with 1, 5 and 10 real terminals is the first thing to measure; if the budget fails, revisit.
- Contributors need Rust and Node toolchains; `CONTRIBUTING.md` must make setup one command.
