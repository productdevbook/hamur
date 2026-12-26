import { join } from "node:path"
import type { HamurContext } from "./context.ts"
import { EMBEDDED_KEY } from "../presets/embedded-key.ts"
import { assetsPath } from "./asset-name.ts"

const q = JSON.stringify

const NODE_FILE = q(join(import.meta.dir, "../presets/node-file.ts"))

const GUARDED_READER = `import guardedTable from "./guarded-files.mjs";
READER_PREPARE
const guardedFiles = {
  assetsPath: ASSETS,
  table: guardedTable,
  async read(path) {
    if (!Object.hasOwn(guardedTable, path)) return undefined;
    const { body, ...entry } = guardedTable[path];
    READER_FILE
    return { ...entry, open: READER_OPEN };
  },
};`

const GUARDED_READERS = {
  bun: {
    prepare: `import { statSync as guardedStat } from "node:fs";
import { fileURLToPath as guardedPath } from "node:url";
const guardedDir = guardedPath(new URL("./guarded/", import.meta.url));`,
    file: `const file = guardedDir + path;
    if (!guardedStat(file, { throwIfNoEntry: false })?.isFile()) return undefined;`,
    open: "(range) => (range ? Bun.file(file).slice(range.start, range.end + 1) : Bun.file(file))",
  },
  node: {
    prepare: `import { statSync as guardedStat } from "node:fs";
import { nodeFile as guardedFile } from ${NODE_FILE};
import { fileURLToPath as guardedPath } from "node:url";
const guardedDir = guardedPath(new URL("./guarded/", import.meta.url));`,
    file: `const file = guardedDir + path;
    if (!guardedStat(file, { throwIfNoEntry: false })?.isFile()) return undefined;`,
    open: "(range) => guardedFile(file, entry.size, range)",
  },
  browser: {
    prepare: "const guardedBytes = new Map();",
    file: `let bytes = guardedBytes.get(path);
    if (!bytes) guardedBytes.set(path, (bytes = Uint8Array.from(atob(body), (char) => char.charCodeAt(0))));`,
    open: "(range) => (range ? bytes.slice(range.start, range.end + 1) : bytes.slice())",
  },
}

/** The reader of the files the build moved out of the platform's file layer, over `./guarded-files.mjs`: from `./guarded/` beside the entry on a node or bun target, from the table's base64 bodies, decoded once, on a browser target. */
export function guardedReader(hamur: HamurContext, target: "bun" | "node" | "browser"): string {
  const reader = GUARDED_READERS[target]
  return GUARDED_READER.replace("READER_PREPARE", reader.prepare)
    .replace("READER_FILE", reader.file)
    .replace("READER_OPEN", reader.open)
    .replace("ASSETS", q(assetsPath(hamur)))
}

export function staticReader(hamur: HamurContext, target: "bun" | "node" | "browser"): string {
  const compiled = hamur.options.preset === "bun-compile"
  const path = q(assetsPath(hamur))
  const open =
    target === "bun"
      ? "(file, size, range) => range ? Bun.file(file).slice(range.start, range.end + 1) : Bun.file(file)"
      : "nodeFile"
  const disk = `diskFiles(import.meta.url, ${path}, ${open})`
  return [
    `import { diskFiles${compiled ? ", embeddedFiles" : ""} } from ${q(join(import.meta.dir, "../presets/static-files.ts"))};`,
    ...(target === "bun" ? [] : [`import { nodeFile } from ${NODE_FILE};`]),
    ...(compiled ? [`const embedded = globalThis[Symbol.for(${q(EMBEDDED_KEY)})];`] : []),
    `const files = ${compiled ? `embedded ? embeddedFiles(embedded, ${path}) : ` : ""}${disk};`,
  ].join("\n")
}
