import { readFileSync } from "node:fs"
import { join } from "node:path"
import { jsxOf } from "../packages/hamur/src/build/source-scan.ts"
import { EXPERIMENTAL_CONFIG } from "../packages/hamur/src/config/schema.ts"
import { jsdocBlocks, lineOf, packageDirs, packageSourceFiles, readPackageJson, relativePath } from "./lib/source.ts"
import { experimentalTag, isInternalKey, type StabilityManifest } from "./lib/stability.ts"

/** What is wrong with the tiers in each package's `hamur.stability` and with the `@experimental` tags in its sources. */
export function checkStability(root: string, keys: readonly string[]): string[] {
  const errors: string[] = []
  const known = new Set([...keys, "*"].map((key) => `experimental.${key}`))
  for (const dir of packageDirs(root)) {
    const pkg = readPackageJson(dir) as StabilityManifest | undefined
    if (!pkg) continue
    const manifest = relativePath(root, join(dir, "package.json"))
    for (const [key, tier] of Object.entries(pkg.hamur?.stability ?? {})) {
      if (isInternalKey(key) && tier !== "internal")
        errors.push(`${manifest}: ${key} ends in internal but its tier is ${tier}`)
      else if (tier !== "experimental" && tier !== "internal")
        errors.push(
          `${manifest}: the tier of ${key} is ${tier}; write "experimental" or "internal", and leave out a stable entry`,
        )
      if (!(key in (pkg.exports ?? {}))) errors.push(`${manifest}: hamur.stability lists ${key}, which exports lacks`)
    }
    for (const file of packageSourceFiles(dir)) {
      const text = readFileSync(file, "utf8")
      if (!text.includes("@experimental")) continue
      for (const block of jsdocBlocks(text, jsxOf(file))) {
        if (!block.text.includes("@experimental")) continue
        const tag = experimentalTag(block.text)
        if (!tag?.split(/,\s*/).every((key) => known.has(key)))
          errors.push(
            `${relativePath(root, file)}:${lineOf(text, block.index)}: @experimental names no key of experimental; write "@experimental experimental.<key>"`,
          )
      }
    }
  }
  return errors
}

if (import.meta.main) {
  const errors = checkStability(process.cwd(), Object.keys(EXPERIMENTAL_CONFIG))
  for (const error of errors) console.error(error)
  if (errors.length > 0) process.exit(1)
  console.log("check:stability: the tier of every entry point is valid")
}
