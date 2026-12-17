import { VIEW_TRANSITION_ATTRIBUTE, viewTransitionFromAttribute } from "./view-transition-option.ts"
import type { NavigateOptions } from "./navigator/index.ts"

export type LinkElement = HTMLAnchorElement | HTMLAreaElement | SVGAElement

const isA = (node: unknown, name: string): boolean => {
  const type = (globalThis as Record<string, unknown>)[name]
  return typeof type === "function" && node instanceof type
}

/** The `href` of a link as written; an SVG `a` may carry it as `xlink:href`. */
export function linkHref(link: { getAttribute(name: string): string | null }): string | null {
  const { href } = link as { href?: unknown }
  return typeof href === "object" && href !== null
    ? (href as SVGAnimatedString).baseVal || null
    : link.getAttribute("href")
}

/** The link an event is on: the first `a[href]`, `area[href]` or SVG `a` of its path, which enters open shadow roots. */
export function linkOf(event: Event): LinkElement | undefined {
  return event
    .composedPath()
    .find(
      (node): node is LinkElement =>
        (isA(node, "HTMLAnchorElement") || isA(node, "HTMLAreaElement") || isA(node, "SVGAElement")) &&
        linkHref(node as LinkElement) !== null,
    )
}

export interface LinkOptionCarrier {
  getAttribute(name: string): string | null
  closest?(selectors: string): LinkOptionCarrier | null
  getRootNode?(): unknown
}

/** The closest element that carries the attribute `name`, `element` first, up through the hosts of open shadow roots. */
export function carrierOf<T extends LinkOptionCarrier>(element: T, name: string): T | null {
  let at: LinkOptionCarrier | undefined = element
  while (typeof at?.closest === "function") {
    const found = at.closest(`[${name}]`)
    if (found) return found as T
    const root = at.getRootNode?.() as { host?: unknown } | undefined
    const host: unknown = root?.host
    // A detached `a` is its own root node, and its `host` is a string.
    at = typeof host === "object" && host !== null ? (host as LinkOptionCarrier) : undefined
  }
  return null
}

/** A `data-hamur-*` option of the closest element carrying it, `element` first; `null` when none does. */
export function linkOption(element: LinkOptionCarrier, name: string): string | null {
  if (typeof element.closest !== "function") return element.getAttribute(name)
  return carrierOf(element, name)?.getAttribute(name) ?? null
}

/** A flag option (`data-hamur-reload`, `data-hamur-replace`, `data-hamur-keepfocus`): on when the closest carrier's value is not `"false"`. */
export function linkFlag(element: LinkOptionCarrier, name: string): boolean {
  return isOn(linkOption(element, name))
}

const isOn = (value: string | null): boolean => value !== null && value !== "false"

/** A `data-hamur-*` option of a submission: the submit button's own attribute, else the one `linkOption` finds from the form. */
export function submitOption(
  form: LinkOptionCarrier,
  submitter: LinkOptionCarrier | null,
  name: string,
): string | null {
  return submitter?.getAttribute(name) ?? linkOption(form, name)
}

export function submitFlag(form: LinkOptionCarrier, submitter: LinkOptionCarrier | null, name: string): boolean {
  return isOn(submitOption(form, submitter, name))
}

/** The scroll, focus and view-transition options of a click or a submission, each read with `option`. */
export function navigationOptions(
  option: (name: string) => string | null,
): Pick<NavigateOptions, "scroll" | "keepFocus" | "viewTransition"> {
  const viewTransition = viewTransitionFromAttribute(option(VIEW_TRANSITION_ATTRIBUTE))
  return {
    ...(option("data-hamur-scroll") === "false" ? { scroll: false } : {}),
    ...(isOn(option("data-hamur-keepfocus")) ? { keepFocus: true } : {}),
    ...(viewTransition === undefined ? {} : { viewTransition }),
  }
}
