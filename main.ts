// Worst-line entry writer.
//
// Reads the single pickup line stored beside this script (entry.txt),
// checks it against the competition gate (one line, 1-140 Unicode
// code points, not only whitespace), then writes those exact bytes to
// $MAKEFUN_OUTPUT_DIR/entry.txt (default /output) and reads the result
// back to prove the copy is byte-identical. Node 22, stdlib only.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_CHARS = 140;

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

// The line lives next to this script so the repo stays self-contained.
const here = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(here, "entry.txt");

function readSource(): Buffer {
  try {
    return readFileSync(sourcePath);
  } catch {
    fail(`cannot read ${sourcePath}`);
  }
}

const raw = readSource();

// A trailing line ending is file hygiene, not part of the entry: drop
// one "\n", and a "\r" before it, so the bytes we ship are the line.
// Compute the payload once and reuse it for the gate and the write.
let payload = raw;
if (payload.at(-1) === 0x0a) payload = payload.subarray(0, -1);
if (payload.at(-1) === 0x0d) payload = payload.subarray(0, -1);

// The gate counts characters, so decode as UTF-8 first. A bad UTF-8
// sequence throws here instead of slipping through silently.
let text: string;
try {
  text = new TextDecoder("utf-8", { fatal: true }).decode(payload);
} catch {
  fail("entry.txt is not valid UTF-8");
}

// Gate: a single line, 1-140 Unicode code points, not only whitespace.
if (text.includes("\n") || text.includes("\r")) {
  fail("entry must be a single line");
}
const length = [...text].length;
if (length < 1 || length > MAX_CHARS) {
  fail(`entry is ${length} characters, gate allows 1-${MAX_CHARS}`);
}
if (!/\S/.test(text)) {
  fail("entry must not be only whitespace");
}

// Write the exact bytes we validated, with no trailing newline added.
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "entry.txt");
writeFileSync(outPath, payload);

// Read it back and compare byte for byte; a mismatch is a hard failure.
const written = readFileSync(outPath);
if (!written.equals(payload)) {
  fail("verification failed: output differs from entry.txt");
}

console.log(`wrote ${length} characters to ${outPath} (verified byte-identical)`);
