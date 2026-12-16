import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { bin, initTypes, REPO, run, starter } from "./init-types.ts"

initTypes("react")

test("a public runtime config key typechecks without a cast and a typo fails", async () => {
  const dir = await starter("config-app", "react")
  await Bun.write(
    join(dir, "hamur.config.ts"),
    `import { defineConfig } from "hamur";\n\nexport default defineConfig(() => ({ framework: "react", runtimeConfig: { public: { apiBase: "/api" } } }));\n`,
  )
  const handler = (key: string) =>
    `import { defineHandler, useRuntimeConfig } from "hamur/server";\nexport const base = defineHandler({ handler: (_, { event }) => ({ base: useRuntimeConfig(event).public.${key} }) });\n`
  await Bun.write(join(dir, "server/base.ts"), handler("apiBase"))
  expect((await run(dir, [process.execPath, bin, "typegen", dir])).output).toContain("Wrote")
  const tsc = () => run(dir, [process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-b"])
  const ok = await tsc()
  expect(ok.output).toBe("")
  await Bun.write(join(dir, "server/base.ts"), handler("apiBaze"))
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.output).toContain("apiBaze")
}, 120_000)

test("an app naming the db, blob and i18n modules typechecks their config keys and server entries without an extra include", async () => {
  const dir = await starter("virtual-modules-app", "react")
  await Bun.write(
    join(dir, "hamur.config.ts"),
    `import { defineConfig } from "hamur";
import db from "@hamur/db";
import blob from "@hamur/blob";
import i18n from "@hamur/i18n";\n\nexport default defineConfig(() => ({ framework: "react", use: [db({ connections: {} }), blob(), i18n({ locales: ["en"], defaultLocale: "en" })] }));\n`,
  )
  await Bun.write(
    join(dir, "server/stores.ts"),
    `export { useDatabase } from "@hamur/db/server";\nexport { useBlob } from "@hamur/blob/server";\n`,
  )
  expect((await run(dir, [process.execPath, bin, "typegen", dir])).output).toContain("Wrote")
  const tsc = await run(dir, [process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-b"])
  expect(tsc.output).toBe("")
  expect(tsc.code).toBe(0)
  await Bun.write(
    join(dir, "hamur.config.ts"),
    (await Bun.file(join(dir, "hamur.config.ts")).text()).replace("use: [", "dbb: {}, use: ["),
  )
  const typo = await run(dir, [process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-b"])
  expect(typo.code).not.toBe(0)
  expect(typo.output).toContain("dbb")
}, 120_000)

describe("asset and CSS imports typecheck in a starter page", () => {
  const page = (declaration: string) =>
    [
      `import logo from "../assets/logo.png";`,
      `import "../assets/main.css";`,
      declaration,
      `export default function Home() {`,
      `  return <img src={logo} alt="" />;`,
      `}`,
      "",
    ].join("\n")

  test("react: a png import is a string and a number annotation fails", async () => {
    const dir = await starter("react-assets", "react")
    await Bun.write(join(dir, "app/assets/logo.png"), "png")
    await Bun.write(join(dir, "app/assets/main.css"), "body { margin: 0; }\n")
    await Bun.write(join(dir, "app/pages/index.tsx"), page(`export const url: string = logo;`))
    const ok = await run(dir, [process.execPath, "run", "typecheck"])
    expect(ok.output).not.toContain("error")
    expect(ok.code).toBe(0)
    await Bun.write(join(dir, "app/pages/index.tsx"), page(`export const n: number = logo;`))
    const wrong = await run(dir, [process.execPath, "run", "typecheck"])
    expect(wrong.code).not.toBe(0)
    expect(wrong.output).toContain("app/pages/index.tsx")
    expect(wrong.output).toContain("TS2322")
  }, 120_000)
})
