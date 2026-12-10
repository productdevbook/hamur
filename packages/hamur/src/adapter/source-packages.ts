import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative, sep } from "node:path"
import { realPath } from "../build/paths.ts"

const INSTALLED = /[\\/]node_modules[\\/]/

export interface SourcePackages {
  /** The real folders of the packages a `node_modules` folder above `rootDir` or `dirs` links from outside any `node_modules` and whose `dependencies` or `peerDependencies` name `dependency`. */
  packages: string[]
  /** The nearest real folder that holds `rootDir`, `dirs` and `packages`. */
  root: string
}

function names(dir: string, dependency: string): boolean {
  try {
    const { dependencies, peerDependencies } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
      dependencies?: object
      peerDependencies?: object
    }
    return [dependencies, peerDependencies].some((listed) => !!listed && dependency in listed)
  } catch {
    return false
  }
}

function linked(modules: string): string[] {
  return readdirSync(modules, { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(modules, entry.name)
      if (entry.name.startsWith("@") && entry.isDirectory())
        return readdirSync(path, { withFileTypes: true })
          .filter((scoped) => scoped.isSymbolicLink())
          .map((scoped) => realPath(join(path, scoped.name)))
      return entry.isSymbolicLink() ? [realPath(path)] : []
    })
    .filter((dir) => !INSTALLED.test(`${dir}${sep}`))
}

function commonDir(a: string, b: string): string {
  let dir = a
  while (relative(dir, b).startsWith("..")) dir = dirname(dir)
  return dir
}

/** The packages of a library that an app and its layers link from a workspace as source, which a compiler of that library takes as the app's own files. */
export function sourcePackages(rootDir: string, dirs: readonly string[], dependency: string): SourcePackages {
  const found = new Set<string>()
  const seen = new Set<string>()
  for (const start of [rootDir, ...dirs]) {
    for (let dir = start; ; dir = dirname(dir)) {
      const modules = join(dir, "node_modules")
      if (!seen.has(modules)) {
        seen.add(modules)
        if (existsSync(modules)) for (const pkg of linked(modules)) if (names(pkg, dependency)) found.add(pkg)
      }
      if (dirname(dir) === dir) break
    }
  }
  const packages = [...found]
  return { packages, root: [...dirs.map(realPath), ...packages].reduce(commonDir, realPath(rootDir)) }
}
