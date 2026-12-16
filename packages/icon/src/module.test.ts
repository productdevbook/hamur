import { join } from "node:path"
import { expect, test } from "bun:test"
import { createContext } from "../../hamur/src/build/context.ts"
import { createApp, linkPackages } from "../../../tests/utils/app.ts"
import module from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

test("the module is named icon and declares its hook", () => {
  expect(module.meta).toEqual({ name: "icon", hooks: ["icon:collections"] })
})

async function publicConfig(icon: string, own = `site: "x"`): Promise<Record<string, unknown>> {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import icon from "@hamur/icon";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [icon(${icon})], runtimeConfig: { public: { ${own} } } }));`,
  )
  try {
    await linkPackages(app.root)
    const hamur = await createContext({ rootDir: app.root })
    await hamur.hooks.callHook("close")
    return hamur.options.runtimeConfig.public
  } finally {
    await app.cleanup()
  }
}

test("mode, size and class of the module options become runtimeConfig.public.icon", async () => {
  expect(await publicConfig(`{ mode: "css", size: 24, class: "big" }`)).toEqual({
    site: "x",
    icon: { mode: "css", size: 24, class: "big" },
  })
})

test("without them runtimeConfig.public has no icon", async () => {
  expect(await publicConfig("")).toEqual({ site: "x" })
})

test("the app's runtimeConfig.public.icon wins over the module's default, per key and per alias", async () => {
  expect(
    await publicConfig(
      `{ size: 24, class: "big", aliases: { logo: "brand:logo", home: "mdi:home" } }`,
      `site: "x", icon: { size: "2em", aliases: { logo: "app:logo" } }`,
    ),
  ).toEqual({
    site: "x",
    icon: { size: "2em", class: "big", aliases: { logo: "app:logo", home: "mdi:home" } },
  })
})
