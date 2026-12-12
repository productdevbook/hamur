import type { VirtualModuleSpec } from "../vfs.ts"
import type { HamurContext } from "../context.ts"
import { join } from "node:path"
import { EMBEDDED_KEY } from "../../presets/embedded-key.ts"

const q = JSON.stringify

/** `#hamur/asset-reader`: `readAsset` on presets that keep the public files next to the server reads them from disk; the others go through the request's origin. */
function assetReaderModule(hamur: HamurContext): string {
  if (hamur.options.preset === "bun-compile") {
    return [
      `import { fileURLToPath } from "node:url";`,
      `import { join } from "node:path";`,
      `import { setAssetReader } from ${q(join(import.meta.dir, "../../server/assets.ts"))};`,
      `const embedded = globalThis[Symbol.for(${q(EMBEDDED_KEY)})];`,
      `const publicDir = fileURLToPath(new URL(import.meta.url.includes("/chunks/") ? "../../public/" : "../public/", import.meta.url));`,
      `setAssetReader(${q(hamur.options.app.baseURL)}, async (path) => {`,
      `  if (embedded) return Object.hasOwn(embedded.files, path) ? new Response(Bun.file(embedded.files[path][0])) : undefined;`,
      `  const body = Bun.file(join(publicDir, path));`,
      `  return (await body.exists()) ? new Response(body) : undefined;`,
      `});`,
      "",
    ].join("\n")
  }
  const bun = hamur.options.preset === "bun"
  return [
    `import { fileURLToPath } from "node:url";`,
    `import { join } from "node:path";`,
    ...(bun
      ? []
      : [
          `import { readFile } from "node:fs/promises";`,
          `import { contentType } from ${q(join(import.meta.dir, "../../shared/static.ts"))};`,
        ]),
    `import { setAssetReader } from ${q(join(import.meta.dir, "../../server/assets.ts"))};`,
    `const publicDir = fileURLToPath(new URL(import.meta.url.includes("/chunks/") ? "../../public/" : "../public/", import.meta.url));`,
    `setAssetReader(${q(hamur.options.app.baseURL)}, async (path) => {`,
    `  const file = join(publicDir, path);`,
    ...(bun
      ? [`  const body = Bun.file(file);`, `  return (await body.exists()) ? new Response(body) : undefined;`]
      : [
          `  try {`,
          `    return new Response(await readFile(file), { headers: { "content-type": contentType(path) } });`,
          `  } catch (error) {`,
          `    if (["ENOENT", "EISDIR", "ENOTDIR"].includes(error.code)) return undefined;`,
          `    throw error;`,
          `  }`,
        ]),
    `});`,
    "",
  ].join("\n")
}

export default {
  id: "#hamur/asset-reader",
  source: (hamur) => () => assetReaderModule(hamur),
} satisfies VirtualModuleSpec
