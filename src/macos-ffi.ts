/**
 * macOS FFI Bindings for Bun
 *
 * NOTE: This file contains FFI bindings that were developed but found to have
 * compatibility issues with Bun's handling of macOS tagged pointers (used by
 * NSNumber, NSString, etc.). The actual implementation uses a Swift helper
 * subprocess instead.
 *
 * These bindings are kept for reference and may work for simpler use cases
 * that don't involve CF/NS object dictionary lookups.
 */

import { dlopen, FFIType, ptr, CString, read } from "bun:ffi";

// Framework paths
const CORE_GRAPHICS_PATH = "/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics";
const CORE_FOUNDATION_PATH = "/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation";
const IMAGE_IO_PATH = "/System/Library/Frameworks/ImageIO.framework/ImageIO";

// CGWindowListOption flags
export const kCGWindowListOptionAll = 0;
export const kCGWindowListOptionOnScreenOnly = (1 << 0);
export const kCGWindowListOptionIncludingWindow = (1 << 3);
export const kCGWindowListExcludeDesktopElements = (1 << 4);

// CGWindowImageOption flags
export const kCGWindowImageDefault = 0;
export const kCGWindowImageBoundsIgnoreFraming = (1 << 0);
export const kCGWindowImageBestResolution = (1 << 3);

// CFStringEncoding
export const kCFStringEncodingUTF8 = 0x08000100;

// Load CoreFoundation
const cf = dlopen(CORE_FOUNDATION_PATH, {
  CFArrayGetCount: {
    args: [FFIType.ptr],
    returns: FFIType.i64,
  },
  CFArrayGetValueAtIndex: {
    args: [FFIType.ptr, FFIType.i64],
    returns: FFIType.ptr,
  },
  CFStringGetCStringPtr: {
    args: [FFIType.ptr, FFIType.u32],
    returns: FFIType.ptr,
  },
  CFStringGetCString: {
    args: [FFIType.ptr, FFIType.ptr, FFIType.i64, FFIType.u32],
    returns: FFIType.bool,
  },
  CFStringGetLength: {
    args: [FFIType.ptr],
    returns: FFIType.i64,
  },
  CFStringCreateWithCString: {
    args: [FFIType.ptr, FFIType.ptr, FFIType.u32],
    returns: FFIType.ptr,
  },
  CFURLCreateWithFileSystemPath: {
    args: [FFIType.ptr, FFIType.ptr, FFIType.i32, FFIType.bool],
    returns: FFIType.ptr,
  },
  CFRelease: {
    args: [FFIType.ptr],
    returns: FFIType.void,
  },
  CFCopyDescription: {
    args: [FFIType.ptr],
    returns: FFIType.ptr,
  },
});

// Load CoreGraphics
const cg = dlopen(CORE_GRAPHICS_PATH, {
  CGWindowListCopyWindowInfo: {
    args: [FFIType.u32, FFIType.u32],
    returns: FFIType.ptr,
  },
});

// Load ImageIO
const imageIO = dlopen(IMAGE_IO_PATH, {
  CGImageDestinationCreateWithURL: {
    args: [FFIType.ptr, FFIType.ptr, FFIType.u64, FFIType.ptr],
    returns: FFIType.ptr,
  },
  CGImageDestinationAddImage: {
    args: [FFIType.ptr, FFIType.ptr, FFIType.ptr],
    returns: FFIType.void,
  },
  CGImageDestinationFinalize: {
    args: [FFIType.ptr],
    returns: FFIType.bool,
  },
});

// Export symbols
export const {
  CFArrayGetCount,
  CFArrayGetValueAtIndex,
  CFStringGetCStringPtr,
  CFStringGetCString,
  CFStringGetLength,
  CFStringCreateWithCString,
  CFURLCreateWithFileSystemPath,
  CFRelease,
  CFCopyDescription,
} = cf.symbols;

export const {
  CGWindowListCopyWindowInfo,
} = cg.symbols;

export const {
  CGImageDestinationCreateWithURL,
  CGImageDestinationAddImage,
  CGImageDestinationFinalize,
} = imageIO.symbols;

// Keep string buffers alive to prevent GC
const stringBuffers: Buffer[] = [];

// Helper to create CFString from JS string
export function createCFString(str: string): number {
  const cStr = Buffer.from(str + "\0", "utf8");
  stringBuffers.push(cStr);
  const result = CFStringCreateWithCString(0, ptr(cStr), kCFStringEncodingUTF8);
  return typeof result === "bigint" ? Number(result) : (result as number);
}

// Helper to extract string from CFString
export function getCFString(cfString: number | bigint): string | null {
  if (!cfString) return null;

  const cfStringPtr = typeof cfString === "bigint" ? Number(cfString) : cfString;

  // Try fast path first
  const cStrPtr = CFStringGetCStringPtr(cfStringPtr, kCFStringEncodingUTF8);
  if (cStrPtr) {
    return new CString(cStrPtr).toString();
  }

  // Fallback: copy to buffer
  const length = Number(CFStringGetLength(cfStringPtr));
  if (length <= 0) return "";

  const bufferSize = length * 4 + 1;
  const buffer = new Uint8Array(bufferSize);
  const success = CFStringGetCString(cfStringPtr, ptr(buffer), bufferSize, kCFStringEncodingUTF8);

  if (!success) return null;

  let end = 0;
  while (end < buffer.length && buffer[end] !== 0) end++;
  return new TextDecoder().decode(buffer.subarray(0, end));
}

// Use libdl to get CoreGraphics constants
const libdl = dlopen("/usr/lib/libdl.dylib", {
  dlopen: {
    args: [FFIType.ptr, FFIType.i32],
    returns: FFIType.ptr,
  },
  dlsym: {
    args: [FFIType.ptr, FFIType.ptr],
    returns: FFIType.ptr,
  },
});

const RTLD_NOW = 2;

function getCGHandle(): number {
  const pathBuf = Buffer.from(CORE_GRAPHICS_PATH + "\0", "utf8");
  const handle = libdl.symbols.dlopen(ptr(pathBuf), RTLD_NOW);
  return typeof handle === "bigint" ? Number(handle) : (handle as number);
}

function getSymbolPointer(handle: number, name: string): number {
  const nameBuf = Buffer.from(name + "\0", "utf8");
  const symbolPtr = libdl.symbols.dlsym(handle, ptr(nameBuf));
  const symbolPtrNum = typeof symbolPtr === "bigint" ? Number(symbolPtr) : (symbolPtr as number);
  if (!symbolPtrNum) throw new Error(`Failed to find symbol: ${name}`);
  const ptrValue = read.ptr(symbolPtrNum);
  return typeof ptrValue === "bigint" ? Number(ptrValue) : (ptrValue as number);
}

// Get CoreGraphics window info key constants
let _cgHandle: number | null = null;

export function getWindowKeys() {
  if (!_cgHandle) {
    _cgHandle = getCGHandle();
  }
  return {
    kCGWindowNumber: getSymbolPointer(_cgHandle, "kCGWindowNumber"),
    kCGWindowName: getSymbolPointer(_cgHandle, "kCGWindowName"),
    kCGWindowOwnerName: getSymbolPointer(_cgHandle, "kCGWindowOwnerName"),
    kCGWindowLayer: getSymbolPointer(_cgHandle, "kCGWindowLayer"),
    kCGWindowBounds: getSymbolPointer(_cgHandle, "kCGWindowBounds"),
  };
}

/**
 * NOTE: The listWindows and captureWindow functions that were here have been
 * moved to swift-helper.swift due to Bun FFI issues with macOS tagged pointers.
 *
 * The issue: When calling CFDictionaryGetValue or objc_msgSend's objectForKey:,
 * the returned NSNumber/CFNumber objects are often tagged pointers (small integer
 * optimization). Bun's FFI returns these with incorrect pointer values, causing
 * crashes when trying to use them.
 *
 * The Swift helper properly handles all these macOS internals and communicates
 * with the CLI via JSON over stdout.
 */
