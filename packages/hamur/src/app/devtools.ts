import type { HydrationMismatch } from "../shared/hydration.ts"

/** The route on screen, each matched route with the loader data the page holds for it. */
export interface DevtoolsCurrentRoute {
  name: string
  path: string
  params: Record<string, string | string[]>
  matches: Array<{ name: string; path: string; data: unknown }>
}

/** One read of the page on screen, of its layout or of a slot. */
export interface DevtoolsRead {
  /** The name of the route that declares it, or `layout:<name>`. */
  level: string
  name: string
  /** What it was asked with; absent for a value of `"start"`, and for a read without an input. */
  input?: unknown
  lazy?: true
  /**
   * `"start"`: the page started with it. `"build"`: it is of the page's payload file. `"fresh"`: a visit takes it without a
   * request. `"stale"`: the next visit asks again. `"pending"` and `"failed"`: a lazy read without a value.
   */
  cache: "start" | "build" | "fresh" | "stale" | "pending" | "failed"
  /** How long its last request took; absent for a value of `"start"` or `"build"`. */
  ms?: number
  /** Its value; absent while there is none. */
  data?: unknown
}

/** What the page holds of its payload; `bytes` is the UTF-8 size of that payload as the serializer writes it. */
export interface DevtoolsPayload {
  data: Record<string, unknown>
  reads: DevtoolsRead[]
  state: Record<string, unknown>
  asyncData: Array<{ key: string; status: string; error?: unknown }>
  bytes: number
}

/** `window.__hamur_devtools`, the page hook a devtools view reads the app through. */
export interface DevtoolsPage {
  readonly version: 1
  router: {
    current(): DevtoolsCurrentRoute
    /** A navigation or a refresh is loading. */
    pending(): boolean
    /** An app path, without `app.baseURL`. */
    navigate(path: string): Promise<void>
  }
  payload(): DevtoolsPayload
  /** Writes through the store `useState` reads, so each adapter re-renders as on its own write. */
  setState(key: string, value: unknown): void
  /** `router.refresh(key)`. */
  refresh(key: string): Promise<void>
  /** The elements of `document.head` in order, as `{ tag, attrs, text }` (`text` is a non-empty `textContent`). */
  head(): Array<{ tag: string; attrs: Record<string, string>; text?: string }>
  /** The `hamur:*` measures the page holds; none with `devServer.timing: false`. */
  marks(): PerformanceEntry[]
  /** The hydration mismatch reports of this page, oldest first; none with `devServer.hydrationMismatch: false`. */
  hydration(): HydrationMismatch[]
  /** The render-mode badge text, `<route name> · <mode>` with the build state in front while it is not up to date; empty when `devServer.indicator` is `false`. */
  badge(): string
  /** `"mark"`: each measure as the core writes it; `"hydration"`: each hydration mismatch report; `"badge"`: the new badge text; returns the function that stops it. */
  on(event: "mark" | "hydration" | "badge", fn: (data: unknown) => void): () => void
  toolbar?: { open(tab?: string): void; close(): void }
}

/** What a devtools tab or app gets beside its canvas. */
export interface DevtoolsAppContext {
  /** `POST <baseURL>_hamur/devtools/api/rpc/<name>`; rejects with the answer's error. */
  rpc<R = unknown>(name: string, args?: unknown): Promise<R>
  /** Pushes a module sends with `useDevChannel().send(event, data, "devtools")`; returns the function that stops it. */
  on(event: string, fn: (data: unknown) => void): () => void
  /** `undefined` in a panel opened alone. */
  page: DevtoolsPage | undefined
  /** Text on the app's toolbar button or the tab's sidebar item; `undefined` removes it. */
  setBadge(text: string | undefined): void
}

export interface DevtoolsApp {
  /** Draws into `canvas`; the function it returns runs when the tab or app is torn down. */
  init(canvas: HTMLElement, ctx: DevtoolsAppContext): void | (() => void) | Promise<void | (() => void)>
}

/** The default export of a devtools tab's `view.entry` or an app's `entry`. */
export function defineDevtoolsApp(app: DevtoolsApp): DevtoolsApp {
  return app
}
