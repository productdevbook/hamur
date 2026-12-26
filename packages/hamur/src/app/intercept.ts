import { clientPathReason, emptyClientPaths, type ClientPaths, type PageProbe } from "./client-paths.ts"
import { stripBase } from "../shared/url.ts"
import { withBase } from "./location.ts"
import { linkFlag, linkHref, submitFlag, type LinkOptionCarrier } from "./anchor.ts"

export interface ClickLike {
  defaultPrevented: boolean
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}

export interface AnchorLike {
  /** The raw `href` attribute. */
  href: string | null
  target: string | null
  download: boolean
  /** The raw `rel` attribute. */
  rel?: string | null
  reload: boolean
  replace?: boolean
  /** It carries an option only the navigator follows, so the navigator takes it to a `#hash` of the page on screen too. */
  takesHash?: boolean
}

export interface AnchorElementLike extends LinkOptionCarrier {
  hasAttribute(name: string): boolean
}

/** The `AnchorLike` of an anchor, `reload` and `replace` read from the closest element carrying each. */
export function anchorLike(anchor: AnchorElementLike): AnchorLike {
  return {
    href: linkHref(anchor),
    target: anchor.getAttribute("target"),
    download: anchor.hasAttribute("download"),
    rel: anchor.getAttribute("rel"),
    reload: linkFlag(anchor, "data-hamur-reload"),
    replace: linkFlag(anchor, "data-hamur-replace"),
  }
}

export interface InterceptContext {
  /** The page's current URL. */
  current: string
  baseURL: string
  /** `#hamur/client-paths`: the URLs the server answers that are not pages. */
  paths?: ClientPaths
  /** The page for a path below `baseURL`; without it the checks that need a page are skipped. */
  matchPage?: PageProbe
  /** `app.history: "hash"`: only an `href` or a form's `action` of `#/<path>` is a page of the app; `current` is the app URL. */
  hash?: boolean
}

export type InterceptDecision = { intercept: true; to: string; replace: boolean } | { intercept: false; reason: string }

const pass = (reason: string): { intercept: false; reason: string } => ({ intercept: false, reason })

function urlReason(url: URL, from: URL, baseURL: string): string | undefined {
  if (url.protocol !== "http:" && url.protocol !== "https:") return "protocol"
  if (url.origin !== from.origin) return "origin"
  const base = baseURL.replace(/\/+$/, "")
  if (base !== "" && url.pathname !== base && !url.pathname.startsWith(`${base}/`)) return "outside-base"
  return undefined
}

function pathReason(url: URL, { baseURL, paths, matchPage }: Omit<InterceptContext, "current">): string | undefined {
  if (!matchPage) return undefined
  return clientPathReason(stripBase(url.pathname, baseURL) ?? url.pathname, paths ?? emptyClientPaths(), matchPage)
}

/** Which clicks the navigator takes over; everything else is a normal browser load. */
export function decideIntercept(
  click: ClickLike,
  anchor: AnchorLike,
  { current, baseURL, paths, matchPage, hash }: InterceptContext,
): InterceptDecision {
  if (click.defaultPrevented) return pass("default-prevented")
  if (click.button !== 0) return pass("button")
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return pass("modifier")
  if (anchor.target && anchor.target !== "_self") return pass("target")
  if (anchor.download) return pass("download")
  if (anchor.reload) return pass("reload")
  if (anchor.href === null || anchor.href === "") return pass("no-href")
  if (hash) {
    if (!anchor.href.startsWith("#/")) return pass("hash-history")
    const to = withBase(anchor.href.slice(1), baseURL)
    return { intercept: true, to, replace: anchor.replace === true || new URL(to, current).href === current }
  }

  const from = new URL(current)
  let url: URL
  try {
    url = new URL(anchor.href, from)
  } catch {
    return pass("invalid-href")
  }
  const outside = urlReason(url, from, baseURL)
  if (outside) return pass(outside)

  if (url.pathname === from.pathname && url.search === from.search && anchor.href.includes("#")) {
    if (!anchor.takesHash || !url.hash) return pass("hash")
  }

  if (anchor.rel?.toLowerCase().split(/\s+/).includes("external")) return pass("external")

  const native = pathReason(url, { baseURL, paths, matchPage })
  if (native) return pass(native)

  return {
    intercept: true,
    to: url.href,
    replace: anchor.replace === true || url.href === from.href,
  }
}

export interface SubmitEventLike {
  defaultPrevented: boolean
}

/** The raw attributes of a `<form>`; `reload` and `replace` are `data-hamur-reload` and `data-hamur-replace`. */
export interface FormLike {
  method: string | null
  action: string | null
  enctype: string | null
  target: string | null
  reload: boolean
  replace: boolean
}

/** The raw `formmethod`, `formaction`, `formenctype` and `formtarget` attributes of the submit button; `reload` is `data-hamur-reload`. */
export interface SubmitterLike {
  formMethod: string | null
  formAction: string | null
  formEnctype: string | null
  formTarget: string | null
  reload?: boolean
}

/** The `FormLike` and `SubmitterLike` of a submission, `reload` and `replace` read from the button, else the closest element carrying each. */
export function submissionOf(
  form: LinkOptionCarrier,
  submitter: LinkOptionCarrier | null,
): [form: FormLike, submitter: SubmitterLike | null] {
  return [
    {
      method: form.getAttribute("method"),
      action: form.getAttribute("action"),
      enctype: form.getAttribute("enctype"),
      target: form.getAttribute("target"),
      reload: submitFlag(form, submitter, "data-hamur-reload"),
      replace: submitFlag(form, submitter, "data-hamur-replace"),
    },
    submitter && {
      formMethod: submitter.getAttribute("formmethod"),
      formAction: submitter.getAttribute("formaction"),
      formEnctype: submitter.getAttribute("formenctype"),
      formTarget: submitter.getAttribute("formtarget"),
    },
  ]
}

/** The query of a GET submission; a file is its name. */
export function urlEncoded(formData: FormData): URLSearchParams {
  const params = new URLSearchParams()
  for (const [name, value] of formData) params.append(name, typeof value === "string" ? value : value.name)
  return params
}

export type SubmitDecision =
  { intercept: true; action: string; replace: boolean } | { intercept: false; reason: string }

function methodOf(value: string | null): "get" | "post" | "dialog" {
  const method = value?.trim().toLowerCase()
  return method === "post" || method === "dialog" ? method : "get"
}

/** The GET forms the navigator takes over; everything else is a native post or load. */
export function decideSubmit(
  event: SubmitEventLike,
  form: FormLike,
  submitter: SubmitterLike | null,
  ctx: InterceptContext,
): SubmitDecision {
  if (event.defaultPrevented) return pass("default-prevented")
  const method = methodOf(submitter?.formMethod ?? form.method)
  // Before the rest: a dialog submit unloads nothing, whatever else the form says.
  if (method === "dialog") return pass("method")
  if (form.reload || submitter?.reload) return pass("reload")
  const target = submitter?.formTarget ?? form.target
  if (target && target.toLowerCase() !== "_self") return pass("target")
  if (method === "post") return pass("post")
  const encType = (submitter?.formEnctype ?? form.enctype)?.trim().toLowerCase()
  if (encType === "multipart/form-data") return pass("get-multipart")
  if (encType === "text/plain") return pass("enctype")

  const from = new URL(ctx.current)
  const raw = submitter?.formAction || form.action
  if (ctx.hash) {
    if (raw && !raw.startsWith("#/")) return pass("hash-history")
    const action = raw ? new URL(withBase(raw.slice(1), ctx.baseURL), from).href : from.href
    return { intercept: true, action, replace: form.replace }
  }
  let url: URL
  try {
    url = new URL(raw || from.href, from)
  } catch {
    return pass("invalid-href")
  }
  const outside = urlReason(url, from, ctx.baseURL)
  if (outside) return pass(outside)
  const native = pathReason(url, ctx)
  if (native) return pass(native)

  return { intercept: true, action: url.href, replace: form.replace }
}
