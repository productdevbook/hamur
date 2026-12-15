import { afterEach, beforeEach, expect, test } from "bun:test"
import { pageScriptHost } from "./page-script-host.ts"
import { createPageScripts, pageScriptElements, pageScriptTag } from "./page-scripts.ts"

const ORIGIN = "https://example.test"

class FakeElement {
  readonly attributes = new Map<string, string>()
  readonly children: FakeElement[] = []
  readonly listeners = new Map<string, () => void>()
  parent: FakeElement | undefined
  added: ((child: FakeElement) => void) | undefined
  readonly baseURI = `${ORIGIN}/docs/a`
  nonce = ""
  async = true
  type = ""

  constructor(readonly localName: string) {}
  get id() {
    return this.attributes.get("id") ?? ""
  }
  getAttribute = (name: string) => this.attributes.get(name) ?? null
  hasAttribute = (name: string) => this.attributes.has(name)
  setAttribute = (name: string, value: string) => void this.attributes.set(name, value)
  addEventListener = (name: string, listener: () => void) => void this.listeners.set(name, listener)
  querySelectorAll = (selector: string) =>
    selector.startsWith("meta") ? this.children.filter((child) => child.localName === "meta") : []
  append(child: FakeElement) {
    child.parent = this
    this.children.push(child)
    this.added?.(child)
  }
  remove() {
    this.parent?.children.splice(this.parent.children.indexOf(this), 1)
  }
}

function element(tag: string, attributes: Record<string, string> = {}): FakeElement {
  const made = new FakeElement(tag)
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, value)
  return made
}

const script = (name: string) => element("script", { src: `/_hamur/${name}.js`, "data-hamur-script": "" })
const link = (name: string) =>
  element("link", { rel: "modulepreload", href: `/_hamur/${name}.js`, "data-hamur-script": "" })
const tag = (name: string) => ({ src: `/_hamur/${name}.js` })
const nameOf = (src: string) => /\/([\w-]+)\.js$/.exec(src)![1]!

/** A document whose browser evaluates each module once, at its first tag, and runs what `files` gives for its name. */
function browser(files: Record<string, { start?(): void; stop?(): void; missing?: true; after?: Promise<void> }> = {}) {
  const log: string[] = []
  const modules = new Map<string, { start(): void; stop(): void }>()
  const evaluate = (src: string) => {
    if (modules.has(src)) return
    const name = nameOf(src)
    let running = false
    modules.set(src, {
      start() {
        if (running) return
        running = true
        log.push(`start ${name}`)
        files[name]?.start?.()
      },
      stop() {
        if (!running) return
        running = false
        log.push(`stop ${name}`)
        files[name]?.stop?.()
      },
    })
    try {
      modules.get(src)!.start()
    } catch (error) {
      reportError(error)
    }
  }
  const head = element("head")
  const body = element("body")
  body.append(element("div", { id: "__hamur" }))
  body.append(element("script", { id: "__hamur_payload", type: "application/json" }))
  head.added = (child) => {
    if (child.localName !== "script") return
    const src = new URL(child.getAttribute("src")!, ORIGIN).href
    const file = files[nameOf(src)]
    void (file?.after ?? Promise.resolve()).then(() => {
      if (!file?.missing) evaluate(src)
      child.listeners.get(file?.missing ? "error" : "load")?.()
    })
  }
  const document = { head, body, baseURI: `${ORIGIN}/docs/a`, createElement: (name: string) => new FakeElement(name) }
  const serve = (...elements: FakeElement[]) => {
    for (const child of elements) {
      head.children.push(child)
      if (child.localName === "script") evaluate(new URL(child.getAttribute("src")!, ORIGIN).href)
    }
  }
  const scripts = createPageScripts(document as unknown as Document, pageScriptHost, async (src) => modules.get(src)!)
  const taken = () => log.splice(0)
  return { document, head, body, serve, scripts, taken }
}

const reported: unknown[] = []
const holder = globalThis as { reportError?: (error: unknown) => void }
const original = holder.reportError
beforeEach(() => {
  reported.length = 0
  holder.reportError = (error) => void reported.push(error)
})
afterEach(() => {
  holder.reportError = original
})

test("the first page starts the document's links, then what the head lists beside them, each file once", async () => {
  const { head, scripts, serve, taken } = browser()
  serve(link("server-only"), link("copy"))
  await scripts.show([tag("copy"), tag("late")], true)
  expect(taken()).toEqual(["start server-only", "start copy", "start late"])
  expect(head.children.filter((child) => child.localName === "script")).toHaveLength(3)
})

test("a tag carries the document's nonce, the integrity and the crossorigin, and runs in order", async () => {
  const { head, scripts } = browser()
  const meta = element("meta", { property: "csp-nonce" })
  meta.nonce = "N"
  head.children.push(meta)
  await scripts.show([{ ...tag("copy"), integrity: "sha384-x", crossorigin: "anonymous" }])
  const [, added] = head.children
  expect([added!.type, added!.async, added!.nonce]).toEqual(["module", false, "N"])
  expect(Object.fromEntries(added!.attributes)).toEqual({
    "data-hamur-script": "",
    integrity: "sha384-x",
    crossorigin: "anonymous",
    src: `${ORIGIN}/_hamur/copy.js`,
  })
})

test("the next page runs the cleanups, the last started first, then starts its list in order, a script of both pages too", async () => {
  const { head, scripts, taken } = browser()
  await scripts.show([tag("layout"), tag("toc"), tag("copy")])
  taken()
  await scripts.show([tag("new"), tag("layout"), tag("other")])
  expect(taken()).toEqual(["stop copy", "stop toc", "stop layout", "start new", "start layout", "start other"])
  await scripts.show([])
  expect(taken()).toEqual(["stop other", "stop layout", "stop new"])
  expect(head.children).toHaveLength(5)
})

test("a page that runs scripts by itself hands them over: the first navigation runs their cleanups", async () => {
  const { scripts, serve, taken } = browser()
  serve(script("layout"), script("copy"))
  taken()
  await scripts.show([tag("layout")])
  expect(taken()).toEqual(["stop copy", "stop layout", "start layout"])
})

test("a newer page wins: a file that arrives after its page was left is stopped at once, and one both pages list runs once", async () => {
  const slow = Promise.withResolvers<void>()
  const { scripts, taken } = browser({ slow: { after: slow.promise }, both: { after: slow.promise } })
  const first = scripts.show([tag("slow"), tag("both")])
  await Bun.sleep(0)
  const second = scripts.show([tag("both")])
  slow.resolve()
  await Promise.all([first, second])
  expect(taken()).toEqual(["start slow", "start both", "stop slow"])
})

test("an error of a function or a cleanup is reported and stops no other script", async () => {
  const start = new Error("start")
  const stop = new Error("stop")
  const { scripts, taken } = browser({
    bad: {
      start() {
        throw start
      },
    },
    rude: {
      stop() {
        throw stop
      },
    },
  })
  await scripts.show([tag("bad"), tag("rude"), tag("copy")])
  expect(reported).toEqual([start])
  await scripts.show([tag("copy")])
  expect(reported).toEqual([start, stop])
  expect(taken()).toEqual(["start bad", "start rude", "start copy", "stop copy", "stop rude", "stop bad", "start copy"])
})

test("a file that does not load leaves the others running and is asked for again on the next page", async () => {
  const file: { missing?: true } = { missing: true }
  const { head, scripts, taken } = browser({ gone: file })
  await scripts.show([tag("gone"), tag("copy")])
  expect(taken()).toEqual(["start copy"])
  expect(head.children).toHaveLength(1)
  delete file.missing
  await scripts.show([tag("gone")])
  expect(taken()).toEqual(["stop copy", "start gone"])
})

test("only the head and the end of the body hold page scripts, not markup that has the attribute", () => {
  const { document, body, head } = browser()
  head.children.push(script("head"))
  body.children.unshift(script("markup"))
  body.children.push(script("end"))
  const found = pageScriptElements(document as unknown as Document, pageScriptHost).map(pageScriptTag)
  expect(found).toEqual([{ src: `${ORIGIN}/_hamur/head.js` }, { src: `${ORIGIN}/_hamur/end.js` }])
  body.children.splice(
    body.children.findIndex((child) => child.id !== "" && child.localName === "script"),
    1,
  )
  expect(pageScriptElements(document as unknown as Document, pageScriptHost)).toHaveLength(1)
})

test("the head's tags at the start of the body count, so a swap runs the cleanup of one there", async () => {
  const { body, scripts, taken, document } = browser()
  const open = element("script", { src: "/_hamur/open.js", "data-hamur-script": "", "data-hamur-head": "" })
  const inner = element("script", { src: "/_hamur/inner.js", "data-hamur-script": "", "data-hamur-head": "" })
  body.children.unshift(open)
  body.children.splice(2, 0, inner)
  expect(pageScriptElements(document as unknown as Document, pageScriptHost)).toEqual([open] as unknown as Element[])
  scripts.adopt()
  await scripts.show([])
  expect(taken()).toEqual(["start open", "stop open"])
})

test("a script named after the page was shown starts after the page's own, at most once, and stops at the next page", async () => {
  const slow = Promise.withResolvers<void>()
  const { scripts, taken } = browser({ slow: { after: slow.promise }, late: { after: slow.promise } })
  const shown = scripts.show([tag("slow")])
  const named = scripts.name([tag("slow"), tag("late")])
  slow.resolve()
  await Promise.all([shown, named])
  await scripts.name([tag("slow"), tag("late")])
  await scripts.name([tag("later")])
  expect(taken()).toEqual(["start slow", "start late", "start later"])
  await scripts.show([])
  expect(taken()).toEqual(["stop later", "stop late", "stop slow"])
})

test("a script named again on a page whose document evaluated it starts again", async () => {
  const { scripts, taken } = browser()
  await scripts.name([tag("copy")])
  await scripts.show([])
  await scripts.show([])
  await scripts.name([tag("copy")])
  expect(taken()).toEqual(["start copy", "stop copy", "start copy"])
})

test("a script the served document runs is not started by a component that names it too", async () => {
  const { scripts, serve, taken } = browser()
  serve(script("copy"))
  await scripts.name([tag("copy"), tag("late")])
  expect(taken()).toEqual(["start copy", "start late"])
})

test("a next page starts the scripts of a head that stays, read after the old page's elements left", async () => {
  const { scripts, taken } = browser()
  let list = [tag("kept"), tag("gone")]
  scripts.follow(() => list)
  await scripts.name(list)
  const shown = scripts.show([tag("page")])
  list = [tag("kept")]
  await shown
  expect(taken()).toEqual(["start kept", "start gone", "stop gone", "stop kept", "start page", "start kept"])
})

test("a page that lists none replaces one whose file was not asked for yet", async () => {
  const { head, scripts, taken } = browser()
  await Promise.all([scripts.show([tag("copy")], true), scripts.show([])])
  expect(taken()).toEqual([])
  expect(head.children).toEqual([])
})
