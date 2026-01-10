#!/usr/bin/swift
// Swift helper for window operations on macOS
// Usage: swift swift-helper.swift list
// Usage: swift swift-helper.swift capture <windowId> <outputPath>

import Foundation
import CoreGraphics
import ScreenCaptureKit
import ImageIO
import UniformTypeIdentifiers

// List all windows using CGWindowListCopyWindowInfo
func listWindows() {
    let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
    guard let windowList = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else {
        print("[]")
        return
    }

    var result: [[String: Any]] = []
    for window in windowList {
        guard let windowId = window[kCGWindowNumber as String] as? Int else { continue }
        let ownerName = window[kCGWindowOwnerName as String] as? String ?? ""
        let windowName = window[kCGWindowName as String] as? String ?? ""
        let layer = window[kCGWindowLayer as String] as? Int ?? 0

        result.append([
            "windowId": windowId,
            "ownerName": ownerName,
            "windowName": windowName,
            "layer": layer
        ])
    }

    if let jsonData = try? JSONSerialization.data(withJSONObject: result, options: []),
       let jsonString = String(data: jsonData, encoding: .utf8) {
        print(jsonString)
    } else {
        print("[]")
    }
}

// Capture a window using ScreenCaptureKit
func captureWindow(windowId: CGWindowID, outputPath: String) async -> Bool {
    do {
        // Get shareable content
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)

        // Find the window with matching ID
        guard let window = content.windows.first(where: { $0.windowID == windowId }) else {
            fputs("Error: Window with ID \(windowId) not found\n", stderr)
            return false
        }

        // Create filter for just this window
        let filter = SCContentFilter(desktopIndependentWindow: window)

        // Configure capture
        let config = SCStreamConfiguration()
        config.width = Int(window.frame.width) * 2  // Retina
        config.height = Int(window.frame.height) * 2
        config.scalesToFit = false
        config.captureResolution = .best
        config.showsCursor = false

        // Capture the image
        let image = try await SCScreenshotManager.captureImage(contentFilter: filter, configuration: config)

        // Save as PNG
        let url = URL(fileURLWithPath: outputPath)
        guard let destination = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else {
            fputs("Error: Failed to create image destination\n", stderr)
            return false
        }

        CGImageDestinationAddImage(destination, image, nil)

        if CGImageDestinationFinalize(destination) {
            return true
        } else {
            fputs("Error: Failed to write image\n", stderr)
            return false
        }
    } catch {
        fputs("Error: \(error.localizedDescription)\n", stderr)
        return false
    }
}

// Main
let args = CommandLine.arguments
if args.count < 2 {
    fputs("Usage: swift swift-helper.swift <list|capture> [args...]\n", stderr)
    exit(1)
}

let command = args[1]

switch command {
case "list":
    listWindows()

case "capture":
    if args.count < 4 {
        fputs("Usage: swift swift-helper.swift capture <windowId> <outputPath>\n", stderr)
        exit(1)
    }
    guard let windowId = UInt32(args[2]) else {
        fputs("Error: Invalid window ID\n", stderr)
        exit(1)
    }
    let outputPath = args[3]

    // Run async capture
    let semaphore = DispatchSemaphore(value: 0)
    var success = false

    Task {
        success = await captureWindow(windowId: windowId, outputPath: outputPath)
        semaphore.signal()
    }

    semaphore.wait()

    if success {
        print("OK")
    } else {
        exit(1)
    }

default:
    fputs("Unknown command: \(command)\n", stderr)
    exit(1)
}
