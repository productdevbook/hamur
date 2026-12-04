import { mkdir, realpath, rm, symlink } from "node:fs/promises"
import { join } from "node:path"

const REPO = join(import.meta.dir, "../..")
const EXAMPLES = join(REPO, "examples")
const bin = join(REPO, "packages/hamur/bin/hamur.ts")

// vue-tsc and svelte-check load the TypeScript 6 JavaScript API, which typescript 7 does not ship; the examples install both.
const checkers: Record<string, { example: string; packages: string[]; bins: Record<string, string> }> = {
  vue: {
    example: "vue-basic",
    packages: ["typescript", "vue-tsc"],
    bins: { tsc: "typescript/bin/tsc", "vue-tsc": "vue-tsc/bin/vue-tsc.js" },
  },
  svelte: {
    example: "svelte-basic",
    packages: ["typescript", "svelte-check"],
    bins: { tsc: "typescript/bin/tsc", "svelte-check": "svelte-check/bin/svelte-check" },
  },
  // linkPackages already linked typescript 6 and @angular/compiler-cli from the adapter.
  angular: { example: "", packages: [], bins: { tsc: "typescript/bin/tsc" } },
}

// The linked node_modules is not an install: give `bun run` the binaries and @types/bun that an installed app has.
export async function linkTooling(dir: string, library: string) {
  await mkdir(join(dir, "node_modules/.bin"), { recursive: true })
  await symlink(bin, join(dir, "node_modules/.bin/hamur"))
  const checker = checkers[library]
  if (checker) {
    const modules = join(EXAMPLES, checker.example, "node_modules")
    for (const name of checker.packages)
      await symlink(await realpath(join(modules, name)), join(dir, "node_modules", name))
    for (const [name, target] of Object.entries(checker.bins))
      await symlink(join(dir, "node_modules", target), join(dir, "node_modules/.bin", name))
  } else {
    await symlink(await realpath(join(REPO, "node_modules/typescript")), join(dir, "node_modules/typescript"))
    await symlink(join(dir, "node_modules/typescript/bin/tsc"), join(dir, "node_modules/.bin/tsc"))
  }
  const types = join(dir, "node_modules/@types")
  await mkdir(types, { recursive: true })
  await rm(join(types, "bun"), { force: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(types, "bun"))
}
