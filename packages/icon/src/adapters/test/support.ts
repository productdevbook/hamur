import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, expect } from "bun:test"
import { createAppContext, createHead, createState, type RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { loadIconCollections } from "../../testing.ts"
import type { IconPayload, IconRuntimeOptions } from "../../types.ts"

const MDI = join(import.meta.dir, "../../../../../tests/fixtures/icon-endpoint/iconify-json/mdi")

export const MDI_HOME_PATH = "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"

export const runtimeOptions: IconRuntimeOptions = {
  prefixes: ["mdi"],
  serverBundle: ["mdi"],
  provider: "server",
  iconifyApiEndpoint: "https://api.iconify.design",
  fetchTimeout: 1500,
  cssSelectorPrefix: "i-",
  cssWherePseudo: true,
}

export const clientBundle: IconPayload = {}

const virtualModules = { "#hamur/icon/options": runtimeOptions, "#hamur/icon/client": clientBundle }

/** Gives the adapters' `Icon` the `#hamur/icon/*` modules the build writes; call it before importing one. */
export function registerVirtualModules(): void {
  Bun.plugin({
    name: "hamur-icon-virtual",
    setup(build) {
      for (const [name, value] of Object.entries(virtualModules))
        build.module(name, () => ({ exports: { default: value }, loader: "object" }))
    },
  })
}

/** Installs the small `@iconify-json/mdi` of the endpoint fixture under a temp cwd, loads it, and stubs `fetch` to throw. */
export function installMdi(): void {
  const cwd = process.cwd()
  const originalFetch = globalThis.fetch
  let root = ""
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "hamur-icon-testing-"))
    mkdirSync(join(root, "node_modules/@iconify-json"), { recursive: true })
    cpSync(MDI, join(root, "node_modules/@iconify-json/mdi"), { recursive: true })
    process.chdir(root)
    loadIconCollections(["mdi"])
    globalThis.fetch = (() => {
      throw new Error("fetch is not allowed in this test")
    }) as unknown as typeof fetch
  })
  afterAll(() => {
    globalThis.fetch = originalFetch
    process.chdir(cwd)
    rmSync(root, { recursive: true, force: true })
  })
}

export function renderContext(component: unknown): RenderContext {
  return {
    url: new URL("http://localhost/"),
    route: { path: "/" },
    tree: { components: [{ id: "page", component }] },
    payload: {},
    head: createHead(),
    app: createAppContext({ state: createState(), config: { public: {} }, head: createHead() }),
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
}

export function expectHome(html: string): void {
  expect(html).toContain(`d="${MDI_HOME_PATH}"`)
  expect(html).toContain('data-hamur-icon="mdi:home"')
}
