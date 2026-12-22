import { readdir, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import type { HamurConfig } from "../../packages/hamur/src/config/types.ts"
import type { RouteRecord } from "../../packages/hamur/src/scan/types.ts"

const LINK = /["'`(]\/([\w-]+)/g

/**
 * Leaves in `app/pages` of a copied conformance app only `names`, the home page and the pages they link to, by the first segment of
 * their path: a test that builds the app for a page or two does not pay for the others, which the conformance builds check.
 */
export async function keepPages(root: string, names: readonly string[]): Promise<void> {
  const dir = join(root, "app/pages")
  const sources = new Map<string, string[]>()
  for (const file of (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())) {
    const path = join(file.parentPath, file.name)
    const name = path
      .slice(dir.length + 1)
      .split(/[\\/]/)[0]!
      .split(".")[0]!
    sources.set(name, [...(sources.get(name) ?? []), path])
  }
  const kept = new Set(["index", "bare", ...names])
  for (const name of kept)
    for (const path of sources.get(name) ?? [])
      for (const [, linked] of (await readFile(path, "utf8")).matchAll(LINK))
        if (sources.has(linked!)) kept.add(linked!)
  for (const [name, paths] of sources) if (!kept.has(name)) await Promise.all(paths.map((path) => rm(path)))
}

/**
 * `pages:extend` of a static build of a conformance app: a page that cannot be written there shows `bare` in its place. It refuses, throws,
 * redirects by a middleware, carries a nonce or has params no build knows, and the static preset stops at such a page that reads a handler.
 * Its route stays, so the links of the other pages keep their types, which Angular's compiler checks in the build.
 */
function withoutRefusing(routes: RouteRecord[]): void {
  const refusing =
    /[\\/]app[\\/]pages[\\/](?:\(app\)|blog[\\/]|boom\.|dash[\\/]|deferred|k77-(?:away|missing)\.|k78-(?:chain|load)|shop[\\/])/
  const bare = () => routes.find((route) => route.path === "/bare")!.file
  const replace = (records: RouteRecord[]) => {
    for (const record of records) {
      if (refusing.test(record.file)) record.file = bare()
      replace(record.children)
    }
  }
  replace(routes)
}

const STATIC_PRERENDER = {
  failOnError: false,
  ignore: [
    "/blog",
    "/boom",
    "/dash",
    "/deferred",
    "/deferred-fail",
    "/k77-away",
    "/k77-missing",
    "/k78-chain",
    "/k78-load",
    "/k78-loadgo",
    "/profile",
    "/settings",
    "/shop",
  ],
}

/** The config of a static build of a conformance app, which leaves the refusing pages out. */
export const STATIC_CONFIG = {
  hooks: { "pages:extend": withoutRefusing },
  prerender: STATIC_PRERENDER,
} satisfies HamurConfig

/** Writes `STATIC_CONFIG` into the config of a copied conformance app. */
export async function useStaticConfig(root: string): Promise<void> {
  const path = join(root, "hamur.config.ts")
  const source = await readFile(path, "utf8")
  const hooks = "  hooks: {"
  if (!source.includes(hooks)) throw new Error(`${path} has no hooks`)
  await writeFile(
    path,
    source.replace(
      hooks,
      () => `  prerender: ${JSON.stringify(STATIC_PRERENDER)},\n${hooks} "pages:extend": ${withoutRefusing},`,
    ),
  )
}
