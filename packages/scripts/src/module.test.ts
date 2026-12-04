import { expect, test } from "bun:test"
import { join } from "node:path"
import { createContext } from "../../hamur/src/build/context.ts"
import { kitState } from "../../hamur/src/kit/context.ts"
import { createApp, linkPackages } from "../../../tests/utils/app.ts"
import module from "./index.ts"
import devtools from "../../devtools/src/index.ts"

test("the module is named scripts with the scripts config key and declares the scripts:registry hook", () => {
  expect(module.meta).toEqual({ name: "scripts", configKey: "scripts", hooks: ["scripts:registry"] })
})

test("the module registers the Scripts devtools tab after the built-in ones, and a build or an app without the module has none", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import devtools from "@hamur/devtools";
import scripts from "@hamur/scripts";
export default { framework: "fake", modules: [devtools, scripts] };`,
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
    const without = await createContext({ rootDir: app.root, dev: true, overrides: { modules: [devtools] } })
    expect(kitState(without).devtools.tabs.map(({ name }) => name)).not.toContain("scripts")
    await without.hooks.callHook("close")
    const built = await createContext({ rootDir: app.root, dev: false })
    expect(kitState(built).devtools.tabs).toEqual([])
    await built.hooks.callHook("close")
  } finally {
    await app.cleanup()
  }
})
