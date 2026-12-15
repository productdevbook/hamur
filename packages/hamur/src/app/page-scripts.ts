import type { payloadId } from "../shared/app-id.ts"
import type { cspNonce } from "../shared/csp.ts"
import type { trustedAttribute } from "./trusted.ts"

/** What the module reads of the base chunks, handed in so that its own chunk imports none of them. */
export interface PageScriptHost {
  /** `PAGE_SCRIPT`. */
  attribute: string
  /** `HEAD_MARK`. */
  headMark: string
  payloadId: typeof payloadId
  cspNonce: typeof cspNonce
  trustedAttribute: typeof trustedAttribute
}

/** What a page lists of one page script. */
export interface PageScriptTag {
  src: string
  integrity?: string
  crossorigin?: string
}

/** The exports of a built page script; both do nothing when called twice. */
interface PageModule {
  start(): void
  stop(): void
}

export interface PageScripts {
  /** Takes over the page scripts the document runs by itself; their cleanups run at the next `show`. */
  adopt(): void
  /** Runs the cleanups of the scripts that run, the last started first, then starts `tags` in their order. `first`: the page the document was served with, whose `modulepreload` links are read too. */
  show(tags: readonly PageScriptTag[], first?: boolean): Promise<void>
  /** Starts those of `tags` the page shown has not started, after the ones it has. */
  name(tags: readonly PageScriptTag[]): Promise<void>
  /** `list` gives the scripts of a head that outlives a swap; each `show` starts them too. */
  follow(list: () => readonly PageScriptTag[]): void
}

/** The page shown: its scripts in their order, of which `next` is the first not started. */
interface ShownPage {
  tags: PageScriptTag[]
  wanted: Set<string>
  next: number
  busy: boolean
}

/**
 * The page script elements of `doc` that only the server or Hamur wrote: those in `head`, the head's tags at the start of
 * `body` and those after the payload at its end. Markup a visitor wrote may hold the same attribute, and it must not get the
 * page's nonce.
 */
export function pageScriptElements(doc: Document, host: PageScriptHost, tag: "script" | "link" = "script"): Element[] {
  const body = [...doc.body.children]
  const markup = body.findIndex((element) => element.getAttribute(host.headMark) === null)
  const payload = body.map((element) => element.id).lastIndexOf(host.payloadId())
  return [
    ...doc.head.children,
    ...body.filter((_, at) => markup === -1 || at < markup || (payload !== -1 && at > payload)),
  ].filter((element) => element.localName === tag && element.getAttribute(host.attribute) === "")
}

/** What the `script` or the `link` of a page script says, with its URL resolved. */
export function pageScriptTag(element: Element): PageScriptTag {
  const integrity = element.getAttribute("integrity")
  const crossorigin = element.getAttribute("crossorigin")
  return {
    src: new URL(element.getAttribute(element.localName === "link" ? "href" : "src") ?? "", element.baseURI).href,
    ...(integrity === null ? {} : { integrity }),
    ...(crossorigin === null ? {} : { crossorigin }),
  }
}

const made = new WeakMap<Document, PageScripts>()

/** The page scripts of `document`, which its navigator or its swaps and its islands share. */
export function pageScriptsOf(document: Document, host: PageScriptHost): PageScripts {
  let scripts = made.get(document)
  if (!scripts) made.set(document, (scripts = createPageScripts(document, host)))
  return scripts
}

/** The page scripts of one document, whose files the browser evaluates once. */
export function createPageScripts(
  document: Document,
  host: PageScriptHost,
  load: (src: string) => Promise<PageModule> = (src) => import(/* @hamur-ignore */ src),
): PageScripts {
  const files = new Map<string, Promise<PageModule | undefined>>()
  const failed: string[] = []
  const followed: Array<() => readonly PageScriptTag[]> = []
  let running: PageModule[] = []
  let page: ShownPage | undefined
  let adopted = Promise.resolve()

  const safely = (run: () => void) => {
    try {
      run()
    } catch (error) {
      reportError(error)
    }
  }

  /** Adds the tag, which checks the `integrity`; `import()` then gives the module that tag evaluated. */
  async function add(tag: PageScriptTag): Promise<PageModule | undefined> {
    const script = document.createElement("script")
    script.type = "module"
    script.async = false
    script.setAttribute(host.attribute, "")
    if (tag.integrity !== undefined) script.setAttribute("integrity", tag.integrity)
    if (tag.crossorigin !== undefined) script.setAttribute("crossorigin", tag.crossorigin)
    const nonce = host.cspNonce(document.head)
    if (nonce) script.nonce = nonce
    script.setAttribute("src", host.trustedAttribute("script", "src", tag.src) as string)
    const arrived = new Promise<boolean>((resolve) => {
      script.addEventListener("load", () => resolve(true), { once: true })
      script.addEventListener("error", () => resolve(false), { once: true })
    })
    document.head.append(script)
    if (!(await arrived)) {
      failed.push(tag.src)
      script.remove()
      return undefined
    }
    // The browser reported an error of the module when the tag evaluated it.
    return load(tag.src).catch(() => undefined)
  }

  function start(tag: PageScriptTag): void {
    files.set(
      tag.src,
      add(tag).then((module) => {
        if (!module) return undefined
        if (!page?.wanted.has(tag.src)) safely(() => module.stop())
        else if (!running.includes(module)) running.push(module)
        return module
      }),
    )
  }

  function adopt(): void {
    const found: Array<Promise<PageModule | undefined>> = []
    for (const tag of pageScriptElements(document, host).map(pageScriptTag)) {
      if (files.has(tag.src)) continue
      const file = add(tag)
      files.set(tag.src, file)
      found.push(file)
    }
    if (!found.length) return
    const before = adopted
    adopted = (async () => {
      await before
      for (const file of found) {
        const module = await file
        if (module) running.push(module)
      }
    })()
  }

  function want(mine: ShownPage, tags: readonly PageScriptTag[]): void {
    for (const tag of tags) {
      const src = new URL(tag.src, document.baseURI).href
      if (mine.wanted.has(src)) continue
      mine.wanted.add(src)
      mine.tags.push({ ...tag, src })
    }
  }

  async function startWanted(mine: ShownPage): Promise<void> {
    mine.busy = true
    await adopted
    while (page === mine && mine.next < mine.tags.length) {
      const left = mine.tags.slice(mine.next++)
      const { src } = left[0]!
      // Tags added together run in their order, so only a file that ran before waits for the ones ahead of it.
      for (const tag of files.has(src) ? [] : left) {
        if (files.has(tag.src)) break
        start(tag)
      }
      const module = await files.get(src)
      if (page !== mine) return
      if (!module) continue
      if (!running.includes(module)) running.push(module)
      safely(() => module.start())
    }
    mine.busy = false
  }

  async function show(tags: readonly PageScriptTag[], first = false): Promise<void> {
    const mine: ShownPage = (page = { tags: [], wanted: new Set(), next: 0, busy: true })
    if (first) want(mine, pageScriptElements(document, host, "link").map(pageScriptTag))
    want(mine, tags)
    adopt()
    await adopted
    if (page !== mine) return
    const left = running.reverse()
    running = []
    for (const module of left) safely(() => module.stop())
    for (const src of failed.splice(0)) files.delete(src)
    // Read here: the islands a swap removed have left their head by now.
    for (const list of followed) want(mine, list())
    await startWanted(mine)
  }

  async function name(tags: readonly PageScriptTag[]): Promise<void> {
    if (!page) {
      // The page the document was served with, whose own scripts started by themselves.
      page = { tags: [], wanted: new Set(), next: 0, busy: false }
      want(page, pageScriptElements(document, host).map(pageScriptTag))
      page.next = page.tags.length
      adopt()
    }
    want(page, tags)
    if (!page.busy && page.next < page.tags.length) await startWanted(page)
  }

  return { adopt, show, name, follow: (list) => void followed.push(list) }
}
