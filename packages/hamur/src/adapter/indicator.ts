import { trustedHTML } from "../app/trusted.ts"

export type BuildState = "ok" | "building" | "failed"
export type IndicatorPosition = "bottom-left" | "bottom-right"
export type IndicatorModes = Record<string, { path: string; mode: string }>

export const INDICATOR_TAG = "hamur-indicator"

interface State {
  enabled: boolean
  position: IndicatorPosition
  modes: IndicatorModes
  baseURL: string
  build: BuildState
  route: string | undefined
  toolbar: boolean
}

const state: State = {
  enabled: false,
  position: "bottom-left",
  modes: {},
  baseURL: "/",
  build: "ok",
  route: undefined,
  toolbar: false,
}
const listeners = new Set<(text: string) => void>()
let host: HTMLElement | undefined
let text: HTMLElement | undefined
let keep: MutationObserver | undefined

/** The route name of a page with no router: the one static route whose path is `pathname`. */
export function routeAt(modes: IndicatorModes, pathname: string, baseURL: string): string | undefined {
  const path = pathname.startsWith(baseURL) ? `/${pathname.slice(baseURL.length)}` : pathname
  const clean = path.length > 1 ? path.replace(/\/+$/, "") : path
  return Object.entries(modes).find(([, entry]) => entry.path === clean)?.[0]
}

/** `<route name> · <mode>`, led by `rebuilding` or `build failed` while the server is not up to date; empty when there is nothing to say. */
export function badgeText(): string {
  const mode = state.route === undefined ? undefined : state.modes[state.route]?.mode
  const route =
    state.route === undefined || state.route === "" ? "" : mode === undefined ? state.route : `${state.route} · ${mode}`
  const build = state.build === "building" ? "rebuilding" : state.build === "failed" ? "build failed" : ""
  return [build, route].filter(Boolean).join(" · ")
}

/** The text of the badge now; empty when `devServer.indicator` is `false`. */
export const badge = (): string => (state.enabled ? badgeText() : "")

export function onBadge(fn: (text: string) => void): () => void {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

const STYLE = `
:host { all: initial; position: fixed; z-index: 2147483645; bottom: 12px; pointer-events: none; color-scheme: light; --raised: #ffffff; --fg: #222120; --ok: #2f9e5b; --busy: #db5e29; --bad: #cf4445; }
:host([data-position="bottom-left"]) { left: 12px; }
:host([data-position="bottom-right"]) { right: 12px; }
@media (prefers-color-scheme: dark) { :host { color-scheme: dark; --raised: #1f1e1d; --fg: #f8f6f4; --ok: #46c27a; --busy: #ff8a4a; --bad: #eb635e; } }
div { display: flex; align-items: center; gap: 6px; height: 24px; padding: 0 10px; border-radius: 12px; background: var(--raised); color: var(--fg); font: 500 12px/1 Inter, system-ui, sans-serif; white-space: nowrap; box-shadow: 0 0 0 1px rgba(128,128,128,0.25), 0 8px 24px -10px rgba(0,0,0,0.5); }
span[data-dot] { width: 8px; height: 8px; border-radius: 50%; background: var(--ok); }
:host([data-build="building"]) span[data-dot] { background: var(--busy); }
:host([data-build="failed"]) span[data-dot] { background: var(--bad); }
`

function mount(): void {
  if (!host) {
    host = document.createElement(INDICATOR_TAG)
    const shadow = host.attachShadow({ mode: "open" })
    shadow.innerHTML = trustedHTML(
      `<style>${STYLE}</style><div role="status"><span data-dot></span><span data-text></span></div>`,
    ) as string
    text = shadow.querySelector("[data-text]") as HTMLElement
    keep = new MutationObserver(() => {
      if (host && host.parentNode !== document.body) document.body.append(host)
    })
  }
  host.dataset.position = state.position
  host.dataset.build = state.build
  if (host.parentNode !== document.body) document.body.append(host)
  keep!.disconnect()
  keep!.observe(document.body, { childList: true })
}

function unmount(): void {
  keep?.disconnect()
  host?.remove()
}

function sync(): void {
  const shown = badge()
  if (state.enabled && !state.toolbar && shown !== "") {
    mount()
    text!.textContent = shown
  } else unmount()
  for (const fn of [...listeners]) fn(shown)
}

/** Called by the page hook when `<hamur-devtools>` is on the page: its toolbar shows the text and this element is not drawn. */
export function setToolbarPresent(present: boolean): void {
  state.toolbar = present
  sync()
}

/** The route on screen, by name. */
export function setBadgeRoute(name: string | undefined): void {
  if (state.route === name) return
  state.route = name
  sync()
}

export interface Indicator {
  status(next: BuildState): void
}

/** Turns the badge on; `modes` is the object `__modes.ts` keeps up to date, so a rescan reaches it. */
export function installIndicator(options: {
  position: IndicatorPosition
  modes: IndicatorModes
  baseURL: string
  route?: boolean
}): Indicator {
  Object.assign(state, { enabled: true, position: options.position, modes: options.modes, baseURL: options.baseURL })
  if (options.route) state.route = routeAt(options.modes, location.pathname, options.baseURL)
  sync()
  return {
    status(next) {
      if (state.build === next) return
      state.build = next
      sync()
    },
  }
}
