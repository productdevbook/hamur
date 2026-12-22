import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { PAGE } from "../bench/large-app/util.ts"
import { planLargeApp } from "../bench/large-app/plan.ts"
import { writeLargeApp } from "../bench/large-app/write.ts"
import { linkPackages } from "./utils/app.ts"
import { WHOLE_BUILD } from "../packages/hamur/src/dev/units.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { freePort } from "./utils/ports.ts"
import { track } from "./utils/processes.ts"
import { stopProcess } from "./utils/processes.ts"

const CHECK_SIZE = 600
const REPO = join(import.meta.dir, "..")
const HAMUR = join(REPO, "packages/hamur/bin/hamur.ts")
const START_MS = 120_000
const EDIT_MS = 60_000
const TIMEOUT = 600_000

/** An answer without what differs per request or per server: its trace and request ids, its payload's time, and the URLs of Bun's dev bundler. */
const normalized = (text: string, root: string) =>
  text
    .replaceAll(root, "<root>")
    .replace(/(name="(?:traceparent|hamur-request-id)" content=")[^"]*/g, "$1")
    .replace(/"loadedAt":\d+/g, '"loadedAt":0')
    .replace(/\/_bun\/(client|asset)\/[^"'\s]*/g, "/_bun/$1/")

interface Server {
  origin: string
  output: () => string
  stop: () => Promise<void>
}

async function until(read: () => Promise<boolean>, what: string, ms: number, log: () => string): Promise<void> {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (await read().catch(() => false)) return
    await Bun.sleep(50)
  }
  throw new Error(`Timed out waiting for ${what}\n${log().slice(-6000)}`)
}

async function dev(root: string, home: { path: string; marker: string }): Promise<Server> {
  const port = freePort()
  const origin = `http://127.0.0.1:${port}`
  let output = ""
  const child = track(
    // At debug level the output says why an edit was served by a build of the whole server.
    Bun.spawn(
      [process.execPath, HAMUR, "dev", ".", "--port", String(port), "--host", "127.0.0.1", "--log-level", "debug"],
      {
        cwd: root,
        env: cliEnv(),
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
      },
    ),
  )
  const drain = async (stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder()
    for await (const chunk of stream) output += decoder.decode(chunk, { stream: true })
  }
  void drain(child.stdout)
  void drain(child.stderr)
  const server = {
    origin,
    output: () => output,
    stop: async () => {
      await stopProcess(child)
    },
  }
  await until(
    async () => (await (await fetch(`${origin}${home.path}`, PAGE)).text()).includes(home.marker),
    "the first page",
    START_MS,
    server.output,
  )
  return server
}

for (const framework of ["react", "vue"] as const) {
  describe(`hamur dev answers each edit of the large app as a fresh start does, ${framework}, ${CHECK_SIZE} files`, () => {
    const plan = planLargeApp(CHECK_SIZE, 1, framework)
    const home = plan.routes.find((route) => route.kind === "page" && route.path === "/")!
    const paths = plan.routes.map((route) => route.path)
    let served: Server | undefined
    let root = ""
    let fresh = ""

    const snapshot = async (origin: string, dir: string) =>
      Promise.all(
        paths.map(async (path) => {
          const response = await fetch(`${origin}${path}`, PAGE)
          return `${response.status} ${normalized(await response.text(), dir)}`
        }),
      )
    /** What `hamur dev`, started on `fresh` with the same files, answers for every planned route. */
    const expected = async () => {
      const server = await dev(fresh, home)
      try {
        return await snapshot(server.origin, fresh)
      } finally {
        await server.stop()
        await rm(join(fresh, ".hamur"), { recursive: true, force: true })
      }
    }
    const edit = async (file: string, change: (text: string) => string) => {
      for (const dir of [fresh, root]) {
        const path = join(dir, file)
        await writeFile(path, change(await readFile(path, "utf8")))
      }
    }
    /** `known` is what a fresh start answered for the same files before. */
    const answersAsFresh = async (before: string[], known?: string[]) => {
      const want = known ?? (await expected())
      expect(want).not.toEqual(before)
      let got: string[] = []
      await until(
        async () => {
          got = await snapshot(served!.origin, root)
          return got.every((page, index) => page === want[index])
        },
        "every route to answer as a fresh start",
        EDIT_MS,
        () => {
          const index = got.findIndex((page, at) => page !== want[at])
          const [one = "", two = ""] = [got[index], want[index]]
          let at = 0
          while (at < one.length && one[at] === two[at]) at++
          return `${served!.output()}\n${paths[index]} answers differently from character ${at}\n--- served\n${one.slice(Math.max(0, at - 300), at + 700)}\n--- fresh\n${two.slice(Math.max(0, at - 300), at + 700)}`
        },
      )
      return want
    }
    /** Whether the generation that serves runs the unit store, which holds a file per module, or a build of the whole server. */
    const fromUnits = async () => {
      const dir = join(root, ".hamur/dev/server")
      const newest = Math.max(...(await readdir(dir)).filter((name) => /^\d+$/.test(name)).map(Number))
      return /^import "[^"]*[\\/]units[\\/][^"]*index\.mjs"/.test(
        await readFile(join(dir, String(newest), "index.mjs"), "utf8"),
      )
    }

    /** `true` when the edit was served from units, else the debug line that says why the whole server was built. */
    const servedFromUnits = async () =>
      (await fromUnits()) ||
      served!
        .output()
        .split("\n")
        .filter((line) => line.includes(WHOLE_BUILD))
        .at(-1)

    beforeAll(async () => {
      root = await mkdtemp(join(tmpdir(), `hamur-dev-rebuild-${framework}-`))
      fresh = await mkdtemp(join(tmpdir(), `hamur-dev-rebuild-${framework}-fresh-`))
      for (const dir of [root, fresh]) {
        await writeLargeApp(dir, plan)
        await linkPackages(dir)
        await symlink(join(REPO, "node_modules/graphql"), join(dir, "node_modules/graphql"))
      }
      served = await dev(root, home)
      await until(
        () => Bun.file(join(root, ".hamur/dev/server/units/index.mjs")).exists(),
        "the unit store",
        START_MS,
        served.output,
      )
    }, TIMEOUT)

    afterAll(async () => {
      await served?.stop()
      await rm(root, { recursive: true, force: true })
      await rm(fresh, { recursive: true, force: true })
    })

    test(
      "a leaf, a util, a layout, an import added and removed, and a load file",
      async () => {
        let before = await snapshot(served!.origin, root)
        let run = 0
        for (const kind of ["leaf", "util", "layout"] as const) {
          const token = `LA-EDIT:${++run}`
          await edit(plan.edits[kind].file, (text) => text.replace("LA-EDIT:0", token))
          before = await answersAsFresh(before)
          expect(before[paths.indexOf(plan.edits[kind].route)]).toContain(token)
          const units = await servedFromUnits()
          if (units !== true)
            console.log(`[windows-dev] units ${framework} ${kind}: ${units}\n${served!.output().slice(-3000)}`)
          expect(units).toBe(true)
        }

        const util = plan.edits.util.file
        const other = [...plan.files.keys()].find(
          (file) => file.startsWith("app/utils/") && file !== util && !plan.imports.get(file)?.length,
        )!
        const name = basename(other).replace(/\.ts$/, "")
        const original = await readFile(join(root, util), "utf8")
        await edit(util, (text) =>
          `import { ${name} } from "#${other}"\n${text}`.replace(/(\$\{x \+ )/, `\${${name}(1)}$1`),
        )
        const unedited = before
        before = await answersAsFresh(before)
        expect(await fromUnits()).toBe(false)
        await edit(util, () => original)
        before = await answersAsFresh(before, unedited)
        expect(await fromUnits()).toBe(false)

        const load = [...plan.files.keys()].find((file) => file.endsWith(".load.ts"))!
        await edit(load, (text) => text.replace("v: ", "v: 1000 + "))
        await answersAsFresh(before)
      },
      TIMEOUT,
    )

    test(
      "a save that does not compile keeps the previous answers, and the next good save serves",
      async () => {
        const util = [...plan.files.keys()].find((file) => file.startsWith("server/utils/"))!
        const before = await snapshot(served!.origin, root)
        const shown = served!.output().length
        await edit(util, (text) => text.replace("export function", "export function ("))
        await until(
          async () => served!.output().slice(shown).includes("The server build failed"),
          "the build error",
          EDIT_MS,
          served!.output,
        )
        expect(await snapshot(served!.origin, root)).toEqual(before)
        await edit(util, (text) =>
          text.replace("export function (", "export function").replace("return `", "return `!"),
        )
        await answersAsFresh(before)
      },
      TIMEOUT,
    )
  })
}
