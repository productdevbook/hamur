import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const WARNING = "HAMUR_KEY is not set; using a key for this process: sealed values do not survive a restart"

const apps: FakeApp[] = []
const stops: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const generation = (n: number) => `export const generation = ${n};\n`

const files = {
  "app/pages/index.ts": `export default () => "home";`,
  "server/generation.ts": generation(1),
  "/api/generation": `import { generation } from "../generation.ts";
export default () => ({ generation });`,
  "/api/seal": `import { seal } from "hamur/server";
export default async () => ({ sealed: await seal({ at: new Date(0) }) });`,
  "/api/unseal": `import { unseal, getQuery } from "hamur/server";
export default async (event) => ({ value: (await unseal(String(getQuery(event).s))) ?? null });`,
  "/api/session": `import { useSession, getQuery } from "hamur/server";
export default async (event) => {
  const session = await useSession(event, { cookie: { secure: false } });
  if (getQuery(event).set) await session.update({ user: "ada" });
  return { data: session.data };
};`,
  "/api/csrf": `import { csrf } from "hamur/server";
export default async (event) => ({ token: await csrf(event, { secure: false }) });`,
}

async function startDev(root: string): Promise<{ origin: string; log: () => string }> {
  const env: Record<string, string | undefined> = { ...process.env }
  delete env.HAMUR_KEY
  const child = Bun.spawn([process.execPath, CLI, "dev", root, "--port", "0"], {
    cwd: root,
    env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  let log = ""
  for (const stream of [child.stdout, child.stderr]) {
    void (async () => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    })()
  }
  stops.push(async () => {
    await stopProcess(child)
  })
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    const origin = log.match(/Local: (\S+?)\/?\n/)?.[1]
    if (origin) return { origin, log: () => log }
    await Bun.sleep(50)
  }
  throw new Error(`the dev server did not start:\n${log}`)
}

const cookiePair = (response: Response, name: string) =>
  response.headers
    .getSetCookie()
    .find((line) => line.startsWith(`${name}=`))!
    .split(";")[0]!

test("without HAMUR_KEY a new SSR process of hamur dev opens the seals, sessions and CSRF tokens of the one before, and warns once, at the first use", async () => {
  const app = await createApp(files)
  apps.push(app)
  const dev = await startDev(app.root)
  const json = async (path: string, init?: RequestInit) => (await fetch(`${dev.origin}${path}`, init)).json()

  expect(await json("/api/generation")).toEqual({ generation: 1 })
  expect(dev.log()).not.toContain(WARNING)
  const { sealed } = (await json("/api/seal")) as { sealed: string }
  const session = cookiePair(await fetch(`${dev.origin}/api/session?set=1`), "hamur-session")
  const issued = await fetch(`${dev.origin}/api/csrf`)
  const { token } = (await issued.json()) as { token: string }
  const csrfCookie = cookiePair(issued, "hamur-csrf")

  await app.write("server/generation.ts", generation(2))
  const deadline = Date.now() + 30_000
  while ((await json("/api/generation").catch(() => null))?.generation !== 2) {
    if (Date.now() > deadline) throw new Error(`the SSR process was not rebuilt:\n${dev.log()}`)
    await Bun.sleep(100)
  }

  expect(await json(`/api/unseal?s=${encodeURIComponent(sealed)}`)).toEqual({
    value: { at: "1970-01-01T00:00:00.000Z" },
  })
  expect(await json("/api/session", { headers: { cookie: session } })).toEqual({ data: { user: "ada" } })
  const post = await fetch(`${dev.origin}/api/csrf`, {
    method: "POST",
    headers: { cookie: csrfCookie, "x-csrf-token": token, origin: dev.origin },
  })
  expect(post.status).toBe(200)
  expect(await post.json()).toEqual({ token })
  expect(dev.log().split(WARNING).length - 1).toBe(1)
}, 90_000)
