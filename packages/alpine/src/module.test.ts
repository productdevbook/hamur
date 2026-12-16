import { afterEach, expect, test } from "bun:test"
import { join, resolve } from "node:path"
import { createContext } from "../../hamur/src/build/context.ts"
import { createApp, linkPackages, type FakeApp } from "../../../tests/utils/app.ts"
import module from "./index.ts"
import { resolveOptions } from "./options.ts"
import { diagnostic } from "hamur/kit"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function appOf(framework: string, alpine: string, files: Record<string, string> = {}): Promise<FakeApp> {
  const config =
    'import alpine from "@hamur/alpine";\nimport { defineConfig } from ' +
    DEFINE_CONFIG +
    "\nexport default defineConfig(() => ({ framework: " +
    JSON.stringify(framework) +
    ", use: [alpine(" +
    alpine +
    ")] }));"
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config)
  apps.push(app)
  await linkPackages(app.root)
  return app
}

const failure = (app: FakeApp) =>
  createContext({ rootDir: app.root }).then(
    () => "",
    (error: Error & { text?: string }) => error.text ?? error.message,
  )

test("the module is named @hamur/alpine and supports html only", () => {
  expect(module.meta).toEqual({ name: "@hamur/alpine", compatibility: { frameworks: ["html"] } })
})

test("another adapter fails the build with the compatibility message", async () => {
  expect(await failure(await appOf("fake", ""))).toBe('Module "@hamur/alpine" supports html; this app uses fake')
})

test("a missing entrypoint fails at setup", async () => {
  const app = await appOf("html", '{ entrypoint: "./app/alpine.ts" }')
  const error = await createContext({ rootDir: app.root }).catch((e: unknown) => e)
  expect(error).toMatchObject({
    code: "HAMUR_E5002",
    text: 'alpine.entrypoint "./app/alpine.ts" does not exist',
    message: diagnostic({ code: "HAMUR_E5002", message: 'alpine.entrypoint "./app/alpine.ts" does not exist' }, {}),
  })
})

test("an entrypoint that exists passes, and the app builds its template", async () => {
  const app = await appOf("html", '{ entrypoint: "./app/alpine.ts" }', {
    "app/alpine.ts": "export default () => {};",
  })
  expect(await failure(app)).toBe("")
})

test("resolveOptions", () => {
  const entrypoint = resolve("/app/app/alpine.ts")
  const ctx = { rootDir: "/app", exists: (path: string) => path === entrypoint }
  expect(resolveOptions(undefined, ctx)).toEqual({})
  expect(resolveOptions({ entrypoint: "./app/alpine.ts" }, ctx)).toEqual({ entrypoint })
  expect(() => resolveOptions({ entrypoint: 3 as never }, ctx)).toThrow("alpine.entrypoint must be a string (got 3)")
})
