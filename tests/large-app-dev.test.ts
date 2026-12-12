import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { editor, PAGE } from "../bench/large-app/util.ts"
import { planLargeApp } from "../bench/large-app/plan.ts"
import { writeLargeApp } from "../bench/large-app/write.ts"
import { linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { clientBundle } from "./utils/dev.ts"
import { freePort } from "./utils/ports.ts"
import { track } from "./utils/processes.ts"
import { stopProcess } from "./utils/processes.ts"

const CHECK_SIZE = 600
const REPO = join(import.meta.dir, "..")
const HAMUR = join(REPO, "packages/hamur/bin/hamur.ts")
const START_MS = 120_000
const EDIT_MS = 60_000
const TIMEOUT = 300_000

async function until(read: () => Promise<boolean>, what: string, ms: number, log: () => string): Promise<void> {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (await read().catch(() => false)) return
    await Bun.sleep(50)
  }
  throw new Error(`Timed out waiting for ${what}\n${log()}`)
}

for (const framework of ["react", "vue"] as const) {
  describe(`hamur dev on the large app, ${framework}, ${CHECK_SIZE} files`, () => {
    const plan = planLargeApp(CHECK_SIZE, 1, framework)
    const home = plan.routes.find((route) => route.kind === "page" && route.path === "/")!
    let root = ""
    let origin = ""
    let output = ""
    let child: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined

    const drain = async (stream: ReadableStream<Uint8Array>) => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) output += decoder.decode(chunk, { stream: true })
    }
    const page = async (path: string) => (await fetch(`${origin}${path}`, PAGE)).text()
    const answered = async (path: string) => {
      const response = await fetch(`${origin}${path}`, PAGE)
      return response.ok ? response.text() : ""
    }

    beforeAll(async () => {
      root = await mkdtemp(join(tmpdir(), `hamur-large-app-dev-${framework}-`))
      await writeLargeApp(root, plan)
      await linkPackages(root)
      await symlink(join(REPO, "node_modules/graphql"), join(root, "node_modules/graphql"))
      const port = freePort()
      origin = `http://127.0.0.1:${port}`
      child = track(
        Bun.spawn([process.execPath, HAMUR, "dev", ".", "--port", String(port), "--host", "127.0.0.1"], {
          cwd: root,
          env: cliEnv(),
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
        }),
      )
      void drain(child.stdout)
      void drain(child.stderr)
      await until(
        async () => (await page(home.path)).includes(home.marker),
        "the first page",
        START_MS,
        () => output,
      )
    }, TIMEOUT)

    afterAll(async () => {
      if (child) await stopProcess(child)
      await rm(root, { recursive: true, force: true })
    })

    for (const kind of ["leaf", "util", "layout"] as const)
      test(
        `an edit of the ${kind} file reaches the page the server renders and the client bundle`,
        async () => {
          const edit = plan.edits[kind]
          const { marker } = plan.routes.find((route) => route.path === edit.route)!
          const change = await editor(root, edit.file)
          await change.apply(1)
          try {
            await until(
              async () => (await page(edit.route)).includes("LA-EDIT:1"),
              `${edit.route} to render "LA-EDIT:1"`,
              EDIT_MS,
              () => output,
            )
            expect((await clientBundle(origin, "LA-EDIT:1", EDIT_MS)).source).toContain("LA-EDIT:1")
          } finally {
            await change.restore()
          }
          await until(
            async () => {
              const html = await answered(edit.route)
              return html.includes(marker) && !html.includes("LA-EDIT:1")
            },
            `${edit.route} to render the restored file`,
            EDIT_MS,
            () => output,
          )
        },
        TIMEOUT,
      )
  })
}
