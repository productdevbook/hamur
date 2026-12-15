import { payloadId } from "../shared/app-id.ts"
import { cspNonce } from "../shared/csp.ts"
import { PAGE_SCRIPT } from "../shared/page-script.ts"
import { trustedAttribute } from "./trusted.ts"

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
}

/**
 * The page script elements of `doc` that only the server or Hamur wrote: those in `head` and those after the payload at the
 * end of `body`. Markup a visitor wrote may hold the same attribute, and it must not get the page's nonce.
 */
export function pageScriptElements(doc: Document, tag: "script" | "link" = "script"): Element[] {
  const body = [...doc.body.children]
  const payload = body.map((element) => element.id).lastIndexOf(payloadId())
  return [...doc.head.children, ...(payload === -1 ? [] : body.slice(payload + 1))].filter(
    (element) => element.localName === tag && element.getAttribute(PAGE_SCRIPT) === "",
  )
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

/** The page scripts of one document, whose files the browser evaluates once. */
export function createPageScripts(
  document: Document,
  load: (src: string) => Promise<PageModule> = (src) => import(/* @hamur-ignore */ src),
): PageScripts {
  const files = new Map<string, Promise<PageModule | undefined>>()
  const failed: string[] = []
  let running: PageModule[] = []
  let wanted: ReadonlySet<string> = new Set()
  let turn = 0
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
    script.setAttribute(PAGE_SCRIPT, "")
    if (tag.integrity !== undefined) script.setAttribute("integrity", tag.integrity)
    if (tag.crossorigin !== undefined) script.setAttribute("crossorigin", tag.crossorigin)
    const nonce = cspNonce(document.head)
    if (nonce) script.nonce = nonce
    script.setAttribute("src", trustedAttribute("script", "src", tag.src) as string)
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
        if (!wanted.has(tag.src)) safely(() => module.stop())
        else if (!running.includes(module)) running.push(module)
        return module
      }),
    )
  }

  function adopt(): void {
    const found: Array<Promise<PageModule | undefined>> = []
    for (const tag of pageScriptElements(document).map(pageScriptTag)) {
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

  async function show(tags: readonly PageScriptTag[], first = false): Promise<void> {
    const mine = ++turn
    const list = new Map<string, PageScriptTag>()
    for (const tag of first ? pageScriptElements(document, "link").map(pageScriptTag) : []) list.set(tag.src, tag)
    for (const tag of tags) {
      const src = new URL(tag.src, document.baseURI).href
      if (!list.has(src)) list.set(src, { ...tag, src })
    }
    wanted = new Set(list.keys())
    adopt()
    await adopted
    if (mine !== turn) return
    const left = running.reverse()
    running = []
    for (const module of left) safely(() => module.stop())
    for (const src of failed.splice(0)) files.delete(src)
    const wantedTags = [...list.values()]
    for (const [at, { src }] of wantedTags.entries()) {
      // Tags added together run in their order, so only a file that ran before waits for the ones ahead of it.
      for (const tag of files.has(src) ? [] : wantedTags.slice(at)) {
        if (files.has(tag.src)) break
        start(tag)
      }
      const module = await files.get(src)
      if (mine !== turn) return
      if (!module) continue
      if (!running.includes(module)) running.push(module)
      safely(() => module.start())
    }
  }

  return { adopt, show }
}
