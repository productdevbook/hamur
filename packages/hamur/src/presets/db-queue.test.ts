import { join } from "node:path"
import { expect, test } from "bun:test"
import { createApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const TASK = {
  "app/pages/index.ts": `export default () => "home";`,
  "server/tasks/mail.ts": `import { defineTask } from "hamur/server";\nexport default defineTask({ run: () => "sent" });`,
}

async function failure(preset: string): Promise<string> {
  const app = await createApp(
    TASK,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, tasks: { queue: { driver: "db" } } }));`,
  )
  try {
    await build(await createContext({ rootDir: app.root }))
    return ""
  } catch (error) {
    return (error as Error).message
  } finally {
    await app.cleanup()
  }
}

test("tasks.queue.driver db fails the build off bun and node, and without @hamur/db", async () => {
  const vercel = await failure("vercel")
  expect(vercel).toContain(
    'tasks.queue.driver "db" runs on the bun and node presets (got "vercel"); use tasks.queue: { name } there',
  )
  expect(vercel).toContain('tasks.queue.driver "db" needs db() in use')
  expect(vercel).not.toContain("tasks.queue is not supported")
  const node = await failure("node")
  expect(node).toContain('tasks.queue.driver "db" needs db() in use')
  expect(node).not.toContain("runs on the bun and node presets")
}, 60_000)
