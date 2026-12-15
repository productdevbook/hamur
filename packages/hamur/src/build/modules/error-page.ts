import type { VirtualModuleSpec } from "../vfs.ts"
import { errorPageFile } from "../module-parts.ts"

const q = JSON.stringify

const LOADERS = {
  ".ts": "ts",
  ".mts": "ts",
  ".cts": "ts",
  ".tsx": "tsx",
  ".jsx": "jsx",
  ".js": "js",
  ".mjs": "js",
  ".cjs": "js",
} as const

/** Whether the file exports `meta`; `undefined` for a file the scanner does not read, as a single-file component. */
async function exportsMeta(file: string): Promise<boolean | undefined> {
  const loader = LOADERS[file.slice(file.lastIndexOf(".")) as keyof typeof LOADERS]
  if (!loader) return undefined
  try {
    return new Bun.Transpiler({ loader }).scan(await Bun.file(file).text()).exports.includes("meta")
  } catch {
    return undefined
  }
}

export default {
  id: "#hamur/error-page",
  source: (hamur) => {
    const { options, adapter } = hamur
    const resolveFromRoot = (specifier: string) => Bun.resolveSync(specifier, options.rootDir)
    return async () => {
      const file = (await errorPageFile(hamur)) ?? (adapter.errorPage && resolveFromRoot(adapter.errorPage))
      if (!file) return "export default undefined;\nexport const meta = undefined;\n"
      const found = await exportsMeta(file)
      if (hamur.errorPageHydrate === "islands") {
        const own =
          found === true
            ? `import { meta as own } from ${q(file)};\n`
            : found === false
              ? "const own = undefined;\n"
              : `import * as page from ${q(file)};\nconst own = page.meta;\n`
        return `${own}export { default } from ${q(file)};\nexport const meta = { ...own, hydrate: "islands" };\n`
      }
      if (found === true) return `export { default, meta } from ${q(file)};\n`
      if (found === false) return `export { default } from ${q(file)};\nexport const meta = undefined;\n`
      return `import * as page from ${q(file)};\nexport default page.default;\nexport const meta = page.meta;\n`
    }
  },
} satisfies VirtualModuleSpec
