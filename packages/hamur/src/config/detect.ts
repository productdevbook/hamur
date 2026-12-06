import { dirname, join, resolve } from "node:path"
import { ConfigError } from "./errors.ts"

/** False only when the package's `package.json` is found and has no `./adapter` export; an unreadable one still counts. */
async function isAdapterPackage(rootDir: string, name: string): Promise<boolean> {
  for (let dir = resolve(rootDir); ; dir = dirname(dir)) {
    const file = Bun.file(join(dir, "node_modules", "@hamur", `adapter-${name}`, "package.json"))
    if (await file.exists()) {
      try {
        const exports = ((await file.json()) as { exports?: unknown }).exports
        return typeof exports === "object" && exports !== null && "./adapter" in exports
      } catch {
        return true
      }
    }
    if (dirname(dir) === dir) return true
  }
}

export async function findAdapterDependencies(rootDir: string): Promise<string[]> {
  const file = Bun.file(join(rootDir, "package.json"))
  if (!(await file.exists())) return []
  const pkg = (await file.json()) as {
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  const names = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})])
  const found: string[] = []
  for (const name of [...names]
    .filter((name) => /^@hamur\/adapter-[^/]+$/.test(name))
    .map((name) => name.slice("@hamur/adapter-".length))) {
    if (await isAdapterPackage(rootDir, name)) found.push(name)
  }
  return found.sort()
}

export async function detectFramework(rootDir: string): Promise<string> {
  const found = await findAdapterDependencies(rootDir)
  if (found.length === 1) return found[0]!
  const hint = `Set "framework" in hamur.config.ts or depend on exactly one @hamur/adapter-<library> package in ${join(rootDir, "package.json")}`
  if (found.length === 0)
    throw new ConfigError(
      "HAMUR_E0002",
      `No Hamur adapter found (looked for @hamur/adapter-react, @hamur/adapter-vue, @hamur/adapter-preact, @hamur/adapter-svelte, @hamur/adapter-solid, @hamur/adapter-html, @hamur/adapter-angular and @hamur/adapter-qwik in dependencies and devDependencies). ${hint}`,
    )
  throw new ConfigError(
    "HAMUR_E0001",
    `Several Hamur adapters found: ${found.map((n) => `@hamur/adapter-${n}`).join(", ")}. ${hint}`,
  )
}
