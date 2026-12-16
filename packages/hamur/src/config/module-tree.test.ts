import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import { defineModule, type ModuleUse } from "hamur/kit"
import type { StandardSchemaV1 } from "hamur/server"

interface VitePlugin {
  name: string
}

// @hamur/vite-compat is not a dependency of the core; its `fromVite` returns a use like this one.
declare function fromVite(plugin: VitePlugin | VitePlugin[]): ModuleUse

type Equal<A, B> = (<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2 ? true : false
declare function same<A, B>(proof: Equal<A, B>): void

declare const atSchema: StandardSchemaV1<{ at: string }, { at: Date }>

// Types only: tsc checks these calls; the test below never runs them.
function typeChecks() {
  const sitemap = defineModule<{ hostname: string; exclude: string[] }>({
    meta: { name: "sitemap" },
    defaults: { exclude: [] },
    setup(options) {
      same<typeof options, { hostname: string; exclude: string[] }>(true)
    },
  })
  // @ts-expect-error hostname is a string
  sitemap({ hostname: 1 })
  sitemap({ exclude: ["/a"] })
  sitemap()

  // @ts-expect-error a module in use is called, even with no options
  defineConfig({ use: [sitemap] })
  // @ts-expect-error a string names no module
  defineConfig({ use: ["./x"] })
  defineConfig({ use: [sitemap()] })

  const stamp = defineModule({
    meta: { name: "stamp" },
    schema: atSchema,
    setup(options) {
      same<typeof options.at, Date>(true)
    },
  })
  stamp({ at: "2026" })
  // @ts-expect-error the call takes the schema's input, where at is a string
  stamp({ at: new Date() })

  const layerC = defineConfig({
    use: [sitemap({ exclude: ["/admin/**"] })],
    routeRules: { "/admin/**": { cache: { maxAge: 5 } } },
  })
  const layerB = defineConfig(({ mode, dev, test }) => ({
    use: [layerC()],
    app: { head: { title: test ? "Test" : dev ? `Dev ${mode}` : "Shop" } },
  }))
  const app = defineConfig(({ mode, command }) => {
    same<typeof command, string | undefined>(true)
    const hostname = mode === "staging" ? "https://staging.example.com" : "https://example.com"
    return { use: [layerB(), sitemap({ hostname })] }
  })
  // @ts-expect-error a config takes no options
  layerB({})
  // @ts-expect-error a layer in use is called like a module
  defineConfig(() => ({ use: [layerC] }))
  // @ts-expect-error hostname is a string inside a layer's function too
  defineConfig(({ dev }) => ({ use: [sitemap({ hostname: dev })] }))

  // @ts-expect-error a module's options go to its call, not to a top-level key
  defineConfig({ use: [sitemap()], sitemap: {} })
  defineConfig({ use: [sitemap()], app: { head: { title: "Shop" } }, routeRules: { "/": { cache: { maxAge: 5 } } } })
  // The one limit: TypeScript checks excess keys of an object literal only where it meets a declared type, not in what a
  // function returns, so this compiles; loading it fails with "sitemap is the options of a module".
  defineConfig(() => ({ use: [sitemap()], sitemap: {} }))

  defineConfig({ use: [fromVite({ name: "mdx" })] })

  return { app, stamp }
}

test("a config built from called modules is checked by tsc", () => {
  expect(typeof typeChecks).toBe("function")
})
