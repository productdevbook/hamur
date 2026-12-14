import { mkdir, realpath, rm } from "node:fs/promises"
import { join } from "node:path"
import { link, linkBin } from "./links.ts"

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
  await linkBin(dir, "hamur", bin)
  const checker = checkers[library]
  if (checker) {
    const modules = join(EXAMPLES, checker.example, "node_modules")
    for (const name of checker.packages)
      await link(await realpath(join(modules, name)), join(dir, "node_modules", name))
    for (const [name, target] of Object.entries(checker.bins))
      await linkBin(dir, name, join(dir, "node_modules", target))
  } else {
    await link(await realpath(join(REPO, "node_modules/typescript")), join(dir, "node_modules/typescript"))
    await linkBin(dir, "tsc", join(dir, "node_modules/typescript/bin/tsc"))
  }
  const types = join(dir, "node_modules/@types")
  await mkdir(types, { recursive: true })
  await rm(join(types, "bun"), { force: true })
  await link(join(REPO, "node_modules/@types/bun"), join(types, "bun"))
}
