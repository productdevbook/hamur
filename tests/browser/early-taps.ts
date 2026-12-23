import type { Page } from "./runner.ts"

/** Opens `path` with the client entry held, so the page is painted and nothing of it hydrates until `release`. */
export async function openHeld(page: Page, path: string): Promise<{ release(): Promise<void> }> {
  const html = await (await fetch(new URL(path, page.origin))).text()
  const entry = html.match(/<script type="module" src="([^"]+)"/)![1]!
  const hold = await page.holdRequests(new URL(entry, page.origin).pathname)
  await page.session.send("Page.navigate", { url: new URL(path, page.origin).href })
  await page.waitFor(
    async () => hold.held(),
    (count) => count > 0,
    "the request of the client entry",
  )
  await page.waitFor(
    () => page.evaluate<boolean>(`document.readyState !== "loading"`),
    Boolean,
    `the document of ${path}`,
  )
  return hold
}

export async function tap(page: Page, id: string): Promise<void> {
  const box = await page.evaluate<{ x: number; y: number }>(
    `(() => { const rect = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect(); return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; })()`,
  )
  const press = { ...box, button: "left", clickCount: 1 } as const
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...box })
  await page.session.send("Input.dispatchMouseEvent", { type: "mousePressed", buttons: 1, ...press })
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseReleased", buttons: 0, ...press })
}

export const text = (page: Page, id: string) =>
  page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent.trim() ?? null`)
export const hydrationWarnings = (page: Page) => page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))

/**
 * Opens `path` with the client entry and the files of `dir` that hold `mark` each held until its own release, so the page
 * hydrates around a part whose code is still on its way.
 */
export async function openPartHeld(page: Page, path: string, dir: string, mark: string) {
  const html = await (await fetch(new URL(path, page.origin))).text()
  const entry = new URL(html.match(/<script type="module" src="([^"]+)"/)![1]!, page.origin).pathname
  const parts = new Set<string>()
  for await (const name of new Bun.Glob("**/*.js").scan({ cwd: dir }))
    if ((await Bun.file(`${dir}/${name}`).text()).includes(mark)) parts.add(`/${name}`)
  if (!parts.size) throw new Error(`no file of ${dir} holds ${mark}`)
  const held = { entry: [] as string[], part: [] as string[] }
  const open = { entry: false, part: false }
  const go = (requestId: string) => page.session.send("Fetch.continueRequest", { requestId }).catch(() => {})
  page.session.on("Fetch.requestPaused", ({ requestId, request }) => {
    const { pathname } = new URL(request.url)
    const kind = pathname === entry ? "entry" : parts.has(pathname) ? "part" : undefined
    if (!kind || open[kind]) void go(requestId)
    else held[kind].push(requestId)
  })
  await page.session.send("Fetch.enable", { patterns: [{ urlPattern: "*.js*" }] })
  await page.session.send("Page.navigate", { url: new URL(path, page.origin).href })
  await page.waitFor(
    async () => held.entry.length > 0 && (await page.evaluate<boolean>(`document.readyState !== "loading"`)),
    Boolean,
    `the document of ${path}`,
  )
  const release = async (kind: "entry" | "part") => {
    open[kind] = true
    await Promise.all(held[kind].splice(0).map(go))
  }
  return { entry: () => release("entry"), part: () => release("part") }
}

/** Types `value` at the caret of the field `id`, as a keyboard would. */
export async function type(page: Page, id: string, value: string): Promise<void> {
  await tap(page, id)
  await page.session.send("Input.insertText", { text: value })
}
