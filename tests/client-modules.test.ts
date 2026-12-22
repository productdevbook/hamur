import { afterEach, expect, test } from "bun:test"
import { mkdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import { buildClient } from "../packages/hamur/src/build/client.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { buildServer } from "../packages/hamur/src/build/server.ts"
import { createApp, type FakeApp } from "./utils/app.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function outputText(app: FakeApp, dir: string): Promise<string> {
  const parts: string[] = []
  for await (const file of new Bun.Glob("**/*.{js,mjs}").scan({ cwd: join(app.root, dir) }))
    parts.push(await Bun.file(join(app.root, dir, file)).text())
  return parts.join("\n")
}

/** A package whose own `import()` reaches a `*.client.<ext>` file of it, as a UI kit's does. */
const library = (name: string, folder: string, extension: string, marker: string) => ({
  [`${folder}/package.json`]: `{ "name": "${name}", "type": "module", "exports": "./index.${extension}" }`,
  [`${folder}/index.${extension}`]: `export const body = "${marker}_BODY_MARKER";\nexport const load = () => import("./draw.client.${extension}").then((m) => m.draw());`,
  [`${folder}/draw.client.${extension}`]: `export const draw = () => "${marker}_CLIENT_MARKER";`,
})

test("a *.client.<ext> file of a dependency or a workspace package is left out of the server build", async () => {
  const app = await createApp({
    "app/pages/index.ts": `import * as dependency from "drawing";\nimport * as workspace from "@ws/widgets";\nexport default () => [dependency.body, workspace.body, String(dependency.load), String(workspace.load)].join();`,
    ...library("drawing", "node_modules/drawing", "js", "DEPENDENCY"),
    ...library("@ws/widgets", "packages/widgets", "ts", "WORKSPACE"),
  })
  apps.push(app)
  await mkdir(join(app.root, "node_modules/@ws"), { recursive: true })
  await symlink(join(app.root, "packages/widgets"), join(app.root, "node_modules/@ws/widgets"), "junction")

  await buildServer(await createContext({ rootDir: app.root }))
  const server = await outputText(app, ".output/server")
  await buildClient(await createContext({ rootDir: app.root }))
  const client = await outputText(app, ".output/public")

  for (const marker of ["DEPENDENCY", "WORKSPACE"]) {
    expect(server).toContain(`${marker}_BODY_MARKER`)
    expect(server).not.toContain(`${marker}_CLIENT_MARKER`)
    expect(client).toContain(`${marker}_CLIENT_MARKER`)
  }
}, 30_000)
