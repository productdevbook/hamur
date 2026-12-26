import { join } from "node:path"
import type { HamurContext } from "./context.ts"
import { EMBEDDED_KEY } from "../presets/embedded-key.ts"
import { assetsPath } from "./asset-name.ts"
import { PRERENDER } from "./module-parts.ts"

const q = JSON.stringify

const STATIC_READER = `import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isPrerenderServer as staticReaderPrerender } from PRERENDER_MODULE;
READER_IMPORTS
const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
const table = (() => {
  try {
    return JSON.parse(readFileSync(new URL("./public-assets.json", import.meta.url), "utf8")).files ?? {};
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
})();
const staticReaderPrerendering = staticReaderPrerender();
const CODINGS = { ".br": "br", ".zst": "zstd", ".gz": "gzip" };
const listed = (path) => {
  if (Object.hasOwn(table, path)) return table[path];
  const dot = path.lastIndexOf(".");
  const suffix = dot === -1 ? "" : path.slice(dot);
  const base = Object.hasOwn(CODINGS, suffix) ? path.slice(0, dot) : undefined;
  const entry = base !== undefined && Object.hasOwn(table, base) ? table[base] : undefined;
  return entry?.encodings?.includes(CODINGS[suffix]) ? {} : undefined;
};
const files = {
  assetsPath: ASSETS,
  table,
  async read(path) {
    if (table === undefined ? !staticReaderPrerendering : !listed(path)) return undefined;
    try {
      const file = publicDir + path;
      const info = statSync(file, { throwIfNoEntry: false });
      if (!info || !info.isFile()) return undefined;
      const entry = table !== undefined && Object.hasOwn(table, path) ? table[path] : undefined;
      const known = entry && entry.size === info.size ? { etag: entry.etag, encodings: entry.encodings ?? [] } : {};
      return { size: info.size, mtimeMs: info.mtimeMs, ...known, open: READER_OPEN };
    } catch {
      return undefined;
    }
  },
};`

/** The reader of `bun-compile`. In the executable the files are the ones `embedded-public.mjs` put on `globalThis` before the server loaded; in the prerender, which runs this same bundle, they are on disk. */
const COMPILED_READER = `import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isPrerenderServer as staticReaderPrerender } from PRERENDER_MODULE;
import { embeddedFile } from ${q(join(import.meta.dir, "../shared/static.ts"))};
const embedded = globalThis[Symbol.for(EMBEDDED_KEY)];
const embeddedFiles = embedded && new Map();
const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
const table = embedded
  ? embedded.table
  : (() => {
      try {
        return JSON.parse(readFileSync(new URL("./public-assets.json", import.meta.url), "utf8")).files ?? {};
      } catch (error) {
        if (error.code === "ENOENT") return undefined;
        throw error;
      }
    })();
const staticReaderPrerendering = staticReaderPrerender();
const CODINGS = { ".br": "br", ".zst": "zstd", ".gz": "gzip" };
const listed = (path) => {
  if (Object.hasOwn(table, path)) return table[path];
  const dot = path.lastIndexOf(".");
  const suffix = dot === -1 ? "" : path.slice(dot);
  const base = Object.hasOwn(CODINGS, suffix) ? path.slice(0, dot) : undefined;
  const entry = base !== undefined && Object.hasOwn(table, base) ? table[base] : undefined;
  return entry?.encodings?.includes(CODINGS[suffix]) ? {} : undefined;
};
const known = (path, size) => {
  const entry = table !== undefined && Object.hasOwn(table, path) ? table[path] : undefined;
  return entry && entry.size === size ? { etag: entry.etag, encodings: entry.encodings ?? [] } : {};
};
const files = {
  assetsPath: ASSETS,
  table,
  async read(path) {
    if (table === undefined ? !staticReaderPrerendering : !listed(path)) return undefined;
    if (embedded) {
      if (!Object.hasOwn(embedded.files, path)) return undefined;
      let file = embeddedFiles.get(path);
      if (!file) {
        const [source, size, mtimeMs] = embedded.files[path];
        file = embeddedFile(path, { size, mtimeMs, ...known(path, size) }, () => Bun.file(source));
        embeddedFiles.set(path, file);
      }
      return file;
    }
    try {
      const file = publicDir + path;
      const info = statSync(file, { throwIfNoEntry: false });
      if (!info || !info.isFile()) return undefined;
      return { size: info.size, mtimeMs: info.mtimeMs, ...known(path, info.size), open: (range) => (range ? Bun.file(file).slice(range.start, range.end + 1) : Bun.file(file)) };
    } catch {
      return undefined;
    }
  },
};`

const NODE_FILE = q(join(import.meta.dir, "../presets/node-file.ts"))

const READERS = {
  bun: {
    imports: "",
    open: "(range) => (range ? Bun.file(file).slice(range.start, range.end + 1) : Bun.file(file))",
  },
  node: {
    imports: `import { nodeFile } from ${NODE_FILE};`,
    open: "(range) => nodeFile(file, info.size, range)",
  },
}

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
  if (hamur.options.preset === "bun-compile")
    return COMPILED_READER.replace("EMBEDDED_KEY", q(EMBEDDED_KEY))
      .replace("PRERENDER_MODULE", q(PRERENDER))
      .replace("ASSETS", q(assetsPath(hamur)))
  const reader = READERS[target === "bun" ? "bun" : "node"]
  return STATIC_READER.replace("READER_IMPORTS\n", reader.imports && `${reader.imports}\n`)
    .replace("READER_OPEN", reader.open)
    .replace("PRERENDER_MODULE", q(PRERENDER))
    .replace("ASSETS", q(assetsPath(hamur)))
}
