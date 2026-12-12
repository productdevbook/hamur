import { expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")

test("hamur dev reads server assets live, in the app's mount and a module's", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dev-assets-"))
  let child: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
  let log = ""
  try {
    await cp(join(import.meta.dir, "fixtures/server-assets"), dir, {
      recursive: true,
      filter: (source) => !source.endsWith(".test.ts"),
    })
    await linkPackages(dir)
    child = Bun.spawn([process.execPath, CLI, "dev", dir, "--port", "0"], {
      env: cliEnv(),
      cwd: dir,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    for (const stream of [child.stdout, child.stderr]) {
      void (async () => {
        const decoder = new TextDecoder()
        for await (const chunk of stream) log += decoder.decode(chunk)
      })()
    }
    const deadline = Date.now() + 30_000
    let origin: string | undefined
    while (!origin && Date.now() < deadline) {
      origin = log.match(/Local: (\S+?)\/?\n/)?.[1]
      await Bun.sleep(50)
    }
    if (!origin) throw new Error(`the dev server did not start:\n${log}`)
    const text = async (path: string) => (await fetch(`${origin}${path}`)).text()
    expect(await text("/api/asset/server/data.json")).toBe('{"answer":42}')
    expect(await text("/api/asset/icons/logo.txt")).toBe("icon bytes")
    await writeFile(join(dir, "server/assets/data.json"), '{"answer":43}')
    await writeFile(join(dir, "server/assets/added.txt"), "added")
    expect(await text("/api/asset/server/data.json")).toBe('{"answer":43}')
    expect(await text("/api/asset/server/added.txt")).toBe("added")
    expect(await (await fetch(`${origin}/api/keys/server`)).json()).toEqual([
      "added.txt",
      "data.json",
      "nested:note.txt",
    ])
    expect(await text("/api/font")).toBe("FONTBYTES")
  } finally {
    if (child) await stopProcess(child)
    await rm(dir, { recursive: true, force: true })
  }
}, 60_000)
