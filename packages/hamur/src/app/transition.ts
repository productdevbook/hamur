import type { Leaving, SwapBase, SwapTargets } from "./swap-targets.ts"

export type TransitionMode = "out-in" | "in-out" | "default"

/** The class transition of a page or layout swap; `name` is the class prefix (`page-enter-active` …). */
export interface PageTransition {
  name: string
  mode?: TransitionMode
  appear?: boolean
  duration?: number | { enter: number; leave: number }
}

export type TransitionLevel = "page" | "layout"
export type TransitionPhase = "enter" | "leave"

const MODES: readonly string[] = ["out-in", "in-out", "default"]
const noop = () => {}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isMs = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0

/** The keys a transition object may hold, each of the right type; `name` only when `named`. */
function isTransitionObject(value: unknown, named: boolean): boolean {
  if (!isObject(value)) return false
  if (value.name !== undefined || named) {
    if (typeof value.name !== "string" || value.name === "") return false
  }
  if (value.mode !== undefined && !MODES.includes(value.mode as string)) return false
  if (value.appear !== undefined && typeof value.appear !== "boolean") return false
  const { duration } = value
  if (
    duration !== undefined &&
    !isMs(duration) &&
    !(isObject(duration) && isMs(duration.enter) && isMs(duration.leave))
  )
    return false
  return true
}

export const isPageTransition = (value: unknown): value is PageTransition => isTransitionObject(value, true)

/** Whether a page's `meta.pageTransition` or `meta.layoutTransition` is a boolean or an object whose keys have the right types. */
export const isTransitionMeta = (value: unknown): boolean =>
  value === undefined || typeof value === "boolean" || isTransitionObject(value, false)

/**
 * The transition of a navigation: `meta` over `app`, key by key; `true` is the app's value, `false` is off.
 * A meta value of the wrong type, or an object that leaves `name` unset, resolves to none.
 */
export function resolveTransition(
  app: { pageTransition?: false | PageTransition; layoutTransition?: false | PageTransition },
  meta: { pageTransition?: unknown; layoutTransition?: unknown },
  level: TransitionLevel,
): PageTransition | undefined {
  const key = level === "page" ? "pageTransition" : "layoutTransition"
  const base = app[key] || undefined
  const own = meta[key]
  if (own === undefined || own === true) return base
  if (!isTransitionObject(own, false)) return undefined
  const merged = { ...base, ...(own as Record<string, unknown>) }
  return isPageTransition(merged) ? merged : undefined
}

function durationOf(transition: PageTransition, phase: TransitionPhase): number | undefined {
  const { duration } = transition
  return typeof duration === "object" ? duration[phase] : duration
}

const list = (value: string | undefined): string[] =>
  (value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
const toMs = (value: string | undefined): number => {
  const number = Number.parseFloat(value ?? "")
  if (!Number.isFinite(number)) return 0
  return value!.trim().endsWith("ms") ? number : number * 1000
}

function longest(durations: string | undefined, delays: string | undefined, counts?: string): number {
  const times = list(durations)
  const waits = list(delays)
  const repeats = list(counts)
  let max = 0
  times.forEach((time, index) => {
    const repeat = Number(repeats.length ? repeats[index % repeats.length] : 1)
    const wait = waits.length ? toMs(waits[index % waits.length]) : 0
    max = Math.max(max, toMs(time) * (Number.isFinite(repeat) ? repeat : 1) + wait)
  })
  return max
}

/** The largest transition `duration + delay` and animation `duration × iteration-count + delay` of `el`, in ms. */
function computedDuration(el: Element): number {
  if (typeof getComputedStyle !== "function") return 0
  const style = getComputedStyle(el)
  return Math.max(
    longest(style.transitionDuration, style.transitionDelay),
    longest(style.animationDuration, style.animationDelay, style.animationIterationCount),
  )
}

const nextFrame = (fn: () => void): void =>
  void (typeof requestAnimationFrame === "function" ? requestAnimationFrame(fn) : setTimeout(fn, 0))

/**
 * `<name>-<phase>-from` and `-active` now, `-from` swapped for `-to` on the next frame, all three removed when
 * `transitionend` or `animationend` fires on `el` itself, after `duration` ms, or after the computed CSS time (0 ends at once),
 * and when `signal` aborts.
 */
export function runTransition(
  el: Element,
  name: string,
  phase: TransitionPhase,
  duration?: number,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) return Promise.resolve()
  const from = `${name}-${phase}-from`
  const active = `${name}-${phase}-active`
  const to = `${name}-${phase}-to`
  return new Promise<void>((resolve) => {
    let done = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(timer)
      el.removeEventListener("transitionend", ended)
      el.removeEventListener("animationend", ended)
      signal?.removeEventListener("abort", finish)
      el.classList.remove(from, active, to)
      resolve()
    }
    const ended = (event: Event) => {
      if (event.target === el) finish()
    }
    el.classList.add(from, active)
    el.addEventListener("transitionend", ended)
    el.addEventListener("animationend", ended)
    signal?.addEventListener("abort", finish)
    nextFrame(() => {
      if (done) return
      el.classList.remove(from)
      el.classList.add(to)
      const ms = duration ?? computedDuration(el)
      if (ms <= 0) return finish()
      timer = setTimeout(finish, ms)
    })
  })
}

const FORM_CONTROLS = new Set(["input", "select", "textarea", "button", "fieldset", "output"])
const DROPPED = new Set(["script", "object", "embed", "link", "source"])

/** A registered custom element runs its constructor and `connectedCallback` again in a clone, so a tree holding one gets no ghost; a hyphenated tag nothing defined (Angular's `ng-component`) runs nothing. */
const hasCustomElement = (element: Element): boolean =>
  [element, ...element.querySelectorAll("*")].some(
    (node) =>
      (typeof customElements !== "undefined" && customElements.get(node.localName) !== undefined) ||
      node.hasAttribute("is"),
  )

/** The clone shows what the element showed and acts on nothing: no group name, no load, no playback, no focus, no script. */
function quiet(ghost: Element): void {
  const all = [ghost, ...ghost.querySelectorAll("*")]
  for (const node of all) {
    const name = node.localName
    node.removeAttribute("autofocus")
    if (FORM_CONTROLS.has(name)) {
      node.removeAttribute("name")
      node.removeAttribute("form")
    } else if (name === "iframe") {
      node.removeAttribute("src")
      node.removeAttribute("srcdoc")
    } else if (name === "video" || name === "audio") {
      node.removeAttribute("autoplay")
      node.removeAttribute("src")
      node.setAttribute("preload", "none")
    }
  }
  for (const node of all) if (node !== ghost && DROPPED.has(node.localName)) node.remove()
}

function ghostOf({ element, old }: Leaving, { ghost: mark, trustedAttribute }: SwapBase): Element {
  const ghost = element.cloneNode(true) as Element
  if (old) {
    if (old.value === null) ghost.removeAttribute(old.name)
    else ghost.setAttribute(old.name, trustedAttribute(ghost.localName, old.name, old.value) as string)
  }
  quiet(ghost)
  ghost.removeAttribute("id")
  for (const inner of ghost.querySelectorAll("[id]")) inner.removeAttribute("id")
  ghost.setAttribute("inert", "")
  ghost.setAttribute("aria-hidden", "true")
  ghost.setAttribute(mark, trustedAttribute(ghost.localName, mark, "") as string)
  return ghost
}

function place(ghost: Element, { parent, next }: Leaving, entering: Element[]): boolean {
  if (next?.isConnected && next.parentNode) return (void next.parentNode.insertBefore(ghost, next), true)
  const first = entering[0]
  if (first?.parentNode) return (void first.parentNode.insertBefore(ghost, first), true)
  if (parent?.isConnected) return (void parent.appendChild(ghost), true)
  return false
}

/** One running swap of the page or layout: its ghosts and classes, until it ends or is aborted. */
export interface Swap {
  /** Resolves once the leave ended (or the swap aborted) and the ghosts are gone. */
  readonly left: Promise<void>
  /** Resolves once the enter ended, or the swap aborted. */
  readonly entered: Promise<void>
  readonly aborted: boolean
  /** `out-in` only starts its enter here, after the scroll; the other modes started theirs with the swap. Safe to call again. */
  enter(): void
  /** Ends every running phase at once, removes the classes, the ghosts and `hidden`. */
  abort(): void
}

/** The steps of an update: ghosts in place, made with what `base` holds, then the leave and the enter by `mode`. */
export function startSwap(transition: PageTransition, { leaving, entering }: SwapTargets, base: SwapBase): Swap {
  const mode = transition.mode ?? "default"
  const controller = new AbortController()
  const { signal } = controller
  const ghosts: Element[] = []
  for (const item of leaving) {
    if (DROPPED.has(item.element.localName) || hasCustomElement(item.element)) continue
    const made = ghostOf(item, base)
    if (place(made, item, entering)) ghosts.push(made)
  }
  const run = (elements: Element[], phase: TransitionPhase) =>
    Promise.all(
      elements.map((element) => runTransition(element, transition.name, phase, durationOf(transition, phase), signal)),
    ).then(noop)
  const dropGhosts = () => {
    for (const ghost of ghosts.splice(0)) ghost.remove()
  }
  const hid = mode === "out-in" ? entering.filter((element) => !element.hasAttribute("hidden")) : []
  const unhide = () => {
    for (const element of hid) element.removeAttribute("hidden")
  }
  let resolveEntered: () => void = noop
  const entered = new Promise<void>((resolve) => (resolveEntered = resolve))
  let started = false
  const enterNow = () => {
    if (started) return
    started = true
    if (mode === "out-in") unhide()
    void run(entering, "enter").then(resolveEntered)
  }
  const leave = () => run(ghosts, "leave").then(dropGhosts)
  let left: Promise<void>
  if (mode === "out-in") {
    for (const element of hid) element.setAttribute("hidden", "")
    left = leave()
  } else if (mode === "in-out") {
    enterNow()
    left = entered.then(() => (signal.aborted ? undefined : leave()))
  } else {
    enterNow()
    left = leave()
  }
  signal.addEventListener("abort", () => {
    dropGhosts()
    unhide()
    resolveEntered()
  })
  return {
    left,
    entered,
    get aborted() {
      return signal.aborted
    },
    enter: enterNow,
    abort: () => controller.abort(),
  }
}

/** The element children of `root` once it has some: now, else when a mutation adds one, else `[]` after `ms`. */
export function whenChildren(root: Element, ms = 1000): Promise<Element[]> {
  const now = () => Array.from(root.children ?? [])
  if (now().length || typeof MutationObserver !== "function") return Promise.resolve(now())
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const watcher = new MutationObserver(() => {
      if (now().length) end()
    })
    const end = () => {
      clearTimeout(timer)
      watcher.disconnect()
      resolve(now())
    }
    watcher.observe(root, { childList: true })
    timer = setTimeout(end, ms)
  })
}
