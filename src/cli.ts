#!/usr/bin/env bun
/**
 * Mac Screenshot CLI
 *
 * A CLI tool for capturing macOS window screenshots using native APIs.
 *
 * Usage:
 *   bun src/cli.ts list              - List all windows with their IDs
 *   bun src/cli.ts capture <id>      - Capture window by ID
 *   bun src/cli.ts capture <id> -o <output.png>  - Capture to specific file
 */

import { $ } from "bun";
import { dirname, join } from "path";

const HELPER_DIR = dirname(import.meta.path);
const COMPILED_HELPER = join(HELPER_DIR, "screenshot-helper");
const SWIFT_HELPER = join(HELPER_DIR, "swift-helper.swift");

// Check if compiled helper exists, otherwise use swift interpreter
async function getHelper(): Promise<string[]> {
  const file = Bun.file(COMPILED_HELPER);
  if (await file.exists()) {
    return [COMPILED_HELPER];
  }
  return ["swift", SWIFT_HELPER];
}

interface WindowInfo {
  windowId: number;
  windowName: string;
  ownerName: string;
  layer: number;
}

function printUsage() {
  console.log(`
Mac Screenshot CLI - Capture macOS windows using native APIs

Usage:
  screenshot list                    List all available windows
  screenshot capture <window-id>     Capture a window by its ID
  screenshot capture <window-id> -o <file.png>  Save to specific file

Commands:
  list        List all on-screen windows with their IDs, titles, and app names
  capture     Capture a screenshot of a specific window

Options:
  -o, --output <file>   Output file path (default: window_<id>.png)
  -h, --help            Show this help message

Examples:
  screenshot list
  screenshot capture 1234
  screenshot capture 1234 -o mywindow.png
`);
}

async function listCommand() {
  try {
    const helper = await getHelper();
    const result = await $`${helper} list`.text();
    const windows: WindowInfo[] = JSON.parse(result);

    if (windows.length === 0) {
      console.log("No windows found. Make sure you have granted screen recording permission.");
      console.log("Go to System Preferences > Security & Privacy > Privacy > Screen Recording");
      return;
    }

    console.log("\nAvailable Windows:\n");
    console.log("  ID        App Name                       Window Title");
    console.log("  --------  -----------------------------  --------------------------------");

    for (const win of windows) {
      // Skip windows without an owner (system windows)
      if (!win.ownerName) continue;

      // Skip menu bar and similar system elements (high layer numbers)
      if (win.layer > 0) continue;

      const id = String(win.windowId).padEnd(8);
      const app = (win.ownerName || "").slice(0, 29).padEnd(30);
      const title = (win.windowName || "(untitled)").slice(0, 32);

      console.log(`  ${id}  ${app} ${title}`);
    }

    console.log("");
  } catch (error) {
    console.error("Error listing windows:", error);
    process.exit(1);
  }
}

async function captureCommand(args: string[]) {
  if (args.length === 0) {
    console.error("Error: Window ID required");
    console.error("Usage: screenshot capture <window-id> [-o output.png]");
    process.exit(1);
  }

  const windowId = parseInt(args[0], 10);
  if (isNaN(windowId)) {
    console.error(`Error: Invalid window ID: ${args[0]}`);
    process.exit(1);
  }

  // Parse output option
  let outputPath = `window_${windowId}.png`;
  const outputIndex = args.findIndex((a) => a === "-o" || a === "--output");
  if (outputIndex !== -1 && args[outputIndex + 1]) {
    outputPath = args[outputIndex + 1];
  }

  // Ensure .png extension
  if (!outputPath.toLowerCase().endsWith(".png")) {
    outputPath += ".png";
  }

  // Convert to absolute path
  if (!outputPath.startsWith("/")) {
    outputPath = join(process.cwd(), outputPath);
  }

  console.log(`Capturing window ${windowId}...`);

  try {
    const helper = await getHelper();
    const result = await $`${helper} capture ${windowId} ${outputPath}`.text();

    if (result.trim() === "OK") {
      console.log(`Screenshot saved to: ${outputPath}`);
    } else {
      console.error("Failed to capture window.");
      console.error("Make sure the window ID is valid and screen recording permission is granted.");
      console.error("Go to System Preferences > Security & Privacy > Privacy > Screen Recording");
      process.exit(1);
    }
  } catch (error: any) {
    console.error("Failed to capture window.");
    if (error.stderr) {
      console.error(error.stderr.toString());
    }
    console.error("Make sure the window ID is valid and screen recording permission is granted.");
    console.error("Go to System Settings > Privacy & Security > Screen Recording");
    process.exit(1);
  }
}

// Main CLI logic
async function main() {
  const args = Bun.argv.slice(2); // Skip 'bun' and script path

  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    printUsage();
    process.exit(0);
  }

  const command = args[0];
  const commandArgs = args.slice(1);

  switch (command) {
    case "list":
      await listCommand();
      break;
    case "capture":
      await captureCommand(commandArgs);
      break;
    default:
      console.error(`Unknown command: ${command}`);
      printUsage();
      process.exit(1);
  }
}

main();
