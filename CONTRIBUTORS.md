# Contributing to mac-screenshot-cli

Thank you for your interest in contributing to mac-screenshot-cli! This document provides guidelines and instructions for contributing.

## Development Environment Setup

### Prerequisites

- macOS (required for native APIs)
- [Bun](https://bun.sh) v1.3.5 or later
- Xcode Command Line Tools (for Swift compilation)

### Getting Started

1. Clone the repository:
   ```bash
   git clone https://github.com/eastlondoner/mac-screenshot-cli.git
   cd mac-screenshot-cli
   ```

2. Install dependencies:
   ```bash
   bun install
   ```

3. Grant screen recording permission:
   - Go to System Settings > Privacy & Security > Screen Recording
   - Add your terminal application

4. Test the CLI:
   ```bash
   bun run list
   bun run capture <window-id>
   ```

### Compiling the Swift Helper

To compile the Swift helper for faster execution:

```bash
swiftc -O -o src/screenshot-helper src/swift-helper.swift
```

## Project Structure

```
src/
├── cli.ts              # Main CLI entry point (TypeScript/Bun)
├── swift-helper.swift  # Native macOS window operations
├── screenshot-helper   # Compiled Swift binary
└── macos-ffi.ts        # Deprecated FFI bindings (reference only)
```

## Code Style

### TypeScript

- Use TypeScript for all new CLI code
- Prefer Bun APIs over Node.js equivalents (see CLAUDE.md)
- Use `const` by default, `let` when reassignment is needed
- Use async/await for asynchronous operations
- Keep functions focused and single-purpose

### Swift

- Follow Swift API Design Guidelines
- Use guard statements for early exits
- Handle errors explicitly with do-catch blocks
- Use meaningful variable names

### General

- No trailing whitespace
- Use 2-space indentation for TypeScript, 4-space for Swift
- Keep lines under 100 characters when practical
- Add comments for non-obvious logic

## Making Changes

1. Create a feature branch:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. Make your changes following the code style guidelines

3. Test your changes:
   ```bash
   bun run list
   bun run capture <window-id> -o test.png
   ```

4. Commit with a clear message:
   ```bash
   git commit -m "Add feature: description of what you added"
   ```

## Submitting a Pull Request

1. Push your branch to GitHub:
   ```bash
   git push -u origin feature/your-feature-name
   ```

2. Open a Pull Request on GitHub

3. In your PR description, include:
   - What the change does
   - Why the change is needed
   - How to test the change
   - Screenshots if applicable (for UI changes)

4. Wait for review and address any feedback

## Reporting Issues

When reporting bugs, please include:

- macOS version
- Bun version (`bun --version`)
- Steps to reproduce the issue
- Expected vs actual behavior
- Any error messages

## Architecture Notes

This project uses a hybrid TypeScript + Swift architecture:

- **TypeScript (Bun)**: Handles CLI parsing, user interaction, and orchestration
- **Swift**: Handles native macOS APIs (CoreGraphics, ScreenCaptureKit)

The Swift helper is necessary because Bun's FFI has issues with macOS tagged pointers used by NSNumber and NSString in dictionary lookups. Communication between layers uses JSON over stdout.

## License

By contributing, you agree that your contributions will be licensed under the same license as the project.
