import { mkdir, rm } from "node:fs/promises"
import { join } from "node:path"
import { bar, sleep, summary } from "./lib/bars.ts"
import { launch } from "./lib/chrome.ts"
import { ROOT, versionsRead } from "./lib/optimizer.ts"

const OUT = join(ROOT, "dist/q2")
const PAGE = join(ROOT, "app/pages/index.tsx")
const TITLE = "Qwik in Bun.build"
const EDITED = "Qwik in Bun.build, edited"
const READY_MS = 60_000

await rm(OUT, { recursive: true, force: true })
await mkdir(OUT, { recursive: true })
console.log(await versionsRead())

// Bun.serve takes dev-bundler plugins only from bunfig's [serve.static], read at process start.
const bunfig = join(OUT, "bunfig.toml")
await Bun.write(bunfig, `[serve.static]\nplugins = [${JSON.stringify(join(ROOT, "dev/plugin.ts"))}]\n`)

const original = await Bun.file(PAGE).text()
const child = Bun.spawn([process.execPath, `--config=${bunfig}`, join(ROOT, "dev/server.ts")], {
  cwd: ROOT,
  stdout: "pipe",
  stderr: "inherit",
})

const serverLog: string[] = []
const ready = (async () => {
  const reader = child.stdout.getReader()
  const decoder = new TextDecoder()
  let text = ""
  let found: string | undefined
  let announce: (url: string) => void = () => {}
  const url = new Promise<string>((done) => (announce = done))
  void (async () => {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      text += decoder.decode(value, { stream: true })
      const lines = text.split("\n")
      text = lines.pop()!
      for (const line of lines) {
        serverLog.push(line)
        console.log(`  [dev] ${line}`)
        const match = /^READY (\S+)/.exec(line)
        if (match && !found) announce((found = match[1]!))
      }
    }
  })()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>(
    (_, fail) =>
      (timer = setTimeout(() => fail(new Error(`the dev server did not start within ${READY_MS / 1000} s`)), READY_MS)),
  )
  const exited = child.exited.then((code) => {
    throw new Error(`the dev server exited with ${code}`)
  })
  try {
    return await Promise.race([url, timeout, exited])
  } finally {
    clearTimeout(timer)
  }
})()

let exitCode = 1
try {
  const origin = (await ready).replace(/\/$/, "")
  const response = await fetch(`${origin}/`)
  const html = await response.text()
  const references = [...html.matchAll(/q-[edw]:[\w-]+="([^"]+)"/g)].flatMap(([, value]) =>
    value!.split("|").map((part) => {
      const [chunk = "", symbol = "", , others = ""] = part.split("#")
      return { chunk, symbol, others: others.split(",").filter(Boolean) }
    }),
  )
  const devUrl = /^\/_hamur\/qwik\/(\w+)\.js$/
  const symbols = [
    ...new Set(
      references.flatMap(({ chunk, symbol, others }) =>
        [chunk, ...others].map((c) => devUrl.exec(c)?.[1] ?? `!${c}#${symbol}`),
      ),
    ),
  ]
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(([, src]) => src)
  bar(
    "the dev SSR (symbolMapper) writes /_hamur/qwik/<symbol>.js for every chunk a q-e: attribute names",
    response.status === 200 && symbols.length > 0 && symbols.every((s) => !s.startsWith("!")),
    `status ${response.status}; attributes: ${[...html.matchAll(/q-[edw]:[\w-]+="[^"]+"/g)].map(([a]) => a).join(" ")}; dev bundler scripts: ${scripts.join(", ")}`,
  )

  const browser = await launch()
  try {
    const tab = await browser.tab()
    await tab.goto(`${origin}/`)
    await sleep(1000)
    const registered = await tab.evaluate<Record<string, boolean>>(
      `Promise.all(${JSON.stringify(symbols)}.map((s) => globalThis.__hamurQwik.get(s).then((v) => [s, typeof v === "function"], () => [s, false]))).then(Object.fromEntries)`,
    )
    bar(
      "every symbol the server wrote is registered by the modules the page imported on load",
      Object.values(registered).length > 0 && Object.values(registered).every(Boolean),
      JSON.stringify(registered),
    )

    const countIs = (text: string) =>
      tab.waitFor(`document.querySelector("#count")?.textContent === ${JSON.stringify(text)}`)
    const before = await tab.evaluate<string>(`document.querySelector("#count")?.textContent`)
    const clicked = tab.requests.length
    await tab.click("button")
    const one = await countIs("Count: 1")
    await tab.click("button")
    const two = await countIs("Count: 2")
    await sleep(300)
    const afterClick = tab.requests.slice(clicked).map((u) => new URL(u).pathname)
    bar(
      "under Bun.serve's dev bundler the counter resumes from the server's text and counts",
      before === "Count: 0" && one && two && afterClick.some((p) => devUrl.test(p)),
      `before: ${JSON.stringify(before)}; after one click ${one ? "Count: 1" : "not Count: 1"}, after two ${two ? "Count: 2" : "not Count: 2"}; requests after the clicks: ${afterClick.join(", ") || "nothing"}`,
    )

    const loadsBefore = tab.loads
    const requestsBefore = tab.requests.length
    const reloaded = tab.nextLoad(20_000)
    await Bun.write(PAGE, original.replace(TITLE, EDITED))
    const didReload = await reloaded
    const edited = await tab.waitFor(`document.querySelector("h1")?.textContent === ${JSON.stringify(EDITED)}`, 10_000)
    const reset = await countIs("Count: 0")
    await sleep(500)
    await tab.click("button")
    const counts = await countIs("Count: 1")
    const afterEdit = tab.requests.slice(requestsBefore).map((u) => new URL(u).pathname)
    bar(
      "an edit of the page reloads it, and the reloaded page renders the edit and counts",
      didReload && tab.loads === loadsBefore + 1 && edited && reset && counts,
      `load events: ${loadsBefore} -> ${tab.loads}; h1 ${edited ? `is "${EDITED}"` : "not edited"}; count ${reset ? "back to 0" : "not reset"}, then ${counts ? "Count: 1" : "no count"}; requests after the edit: ${afterEdit.join(", ")}`,
    )

    const errors = tab.problems.filter((p) => !/^console\.(log|info|debug)\b/.test(p))
    const notes = tab.problems.filter((p) => /^console\.(log|info|debug)\b/.test(p))
    bar(
      "no exception, console error or warning, or failed request in the page",
      errors.length === 0,
      `${errors.join("\n") || "none"}${notes.length ? `\nother console output: ${notes.join(" | ")}` : ""}`,
    )
    const step = await (await fetch(`${origin}/__step`)).json()
    console.log(
      `\ndev client step: core self-imports rewritten [${step.selfImports.join(", ")}]; __EXPERIMENTAL__ replaced ${JSON.stringify(step.replaced)}; ${Object.keys(step.registered).length} symbols registered: ${Object.keys(step.registered).join(", ")}`,
    )
    console.log(browser.version)
  } finally {
    await browser.close()
  }
  exitCode = summary()
} finally {
  await Bun.write(PAGE, original)
  child.kill()
  await child.exited
}
process.exit(exitCode)
