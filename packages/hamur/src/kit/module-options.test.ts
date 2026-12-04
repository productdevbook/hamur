import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import { defineModule } from "hamur/kit"
import { createContext } from "../build/context.ts"
import { createApp } from "../../../../tests/utils/app.ts"

declare module "hamur" {
  interface HamurModuleOptions {
    typedOptionsModule?: { hostname?: string; limit?: number }
  }
}

test("a module's options are typed under its configKey in defineConfig", () => {
  const config = defineConfig({ typedOptionsModule: { hostname: "https://x.test", limit: 2 } })
  // @ts-expect-error limit is a number
  defineConfig({ typedOptionsModule: { limit: "2" } })
  expect(config.typedOptionsModule?.limit).toBe(2)
})

test("the options of a [module, options] pair are checked against the module's own options type", () => {
  const sitemap = defineModule<{ hostname: string; limit: number }>({ meta: { name: "sitemap" } })
  const plain = (options: { any: boolean }) => void options
  const config = defineConfig({
    modules: [sitemap, [sitemap, { hostname: "https://x.test" }], [plain, { anything: 1 }]],
  })
  // @ts-expect-error hostname is a string
  defineConfig({ modules: [[sitemap, { hostname: 1 }]] })
  // @ts-expect-error limit is a number, also next to another module
  defineConfig({ modules: [plain, [sitemap, { limit: "2" }]] })
  expect(config.modules).toHaveLength(3)
})

test("setup receives the options from the config key over the defaults", async () => {
  const received: unknown[] = []
  const module = defineModule<{ hostname: string; limit: number }>({
    meta: { name: "typedOptionsModule", configKey: "typedOptionsModule" },
    defaults: { hostname: "", limit: 1 },
    setup(options) {
      received.push(options)
    },
  })
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  try {
    await createContext({
      rootDir: app.root,
      overrides: { framework: "fake", modules: [module as never], typedOptionsModule: { hostname: "https://x.test" } },
    })
    expect(received).toEqual([{ hostname: "https://x.test", limit: 1 }])
  } finally {
    await app.cleanup()
  }
})
