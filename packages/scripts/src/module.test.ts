import { expect, test } from "bun:test"
import { join } from "node:path"
import { createContext } from "../../hamur/src/build/context.ts"
import { kitState } from "../../hamur/src/kit/context.ts"
import { createApp, linkPackages } from "../../../tests/utils/app.ts"
import module from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

test("the module is named scripts and declares the scripts:registry hook", () => {
  expect(module.meta).toEqual({ name: "scripts", hooks: ["scripts:registry"] })
})

test("the module registers the Scripts devtools tab after the built-in ones, and a build or an app without the module has none", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import devtools from "@hamur/devtools";
import scripts from "@hamur/scripts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [devtools(), scripts()] }));`,
  )
  try {
    await linkPackages(app.root)
    const dev = await createContext({ rootDir: app.root, dev: true })
    const tabs = kitState(dev).devtools.tabs
    expect(tabs.at(-1)).toMatchObject({
      name: "scripts",
      title: "Scripts",
      module: "scripts",
      view: { type: "module", entry: join(import.meta.dir, "devtools.ts") },
    })
    expect(tabs.at(-4)!.name).toBe("terminals")
    await dev.hooks.callHook("close")
    const bare = await createApp(
      { "app/pages/index.ts": `export default () => "home";` },
      `import devtools from "@hamur/devtools";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [devtools()] }));`,
    )
    try {
      await linkPackages(bare.root)
      const without = await createContext({ rootDir: bare.root, dev: true })
      expect(kitState(without).devtools.tabs.map(({ name }) => name)).not.toContain("scripts")
      await without.hooks.callHook("close")
    } finally {
      await bare.cleanup()
    }
    const built = await createContext({ rootDir: app.root, dev: false })
    expect(kitState(built).devtools.tabs).toEqual([])
    await built.hooks.callHook("close")
  } finally {
    await app.cleanup()
  }
})
