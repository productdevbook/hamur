export const SETTINGS_KEY = "hamur:devtools"

export const PLACEMENTS = [
  "bottom-center",
  "bottom-left",
  "bottom-right",
  "top-center",
  "top-left",
  "top-right",
] as const
export type Placement = (typeof PLACEMENTS)[number]

export const THEMES = ["system", "light", "dark"] as const
export type Theme = (typeof THEMES)[number]

export const MIN_SCALE = 0.75
export const MAX_SCALE = 1.5

export const MIN_PANEL_WIDTH = 240
export const MIN_PANEL_HEIGHT = 120

export interface PanelRect {
  x: number
  y: number
  width: number
  height: number
}

/** `{ dock: "bottom" }` is the panel at the bottom edge with the kept `height`. */
export type PanelFrame = { dock: "bottom" } | PanelRect

export const isDocked = (frame: PanelFrame | undefined): frame is { dock: "bottom" } | undefined =>
  frame === undefined || "dock" in frame

/** Where the pill was dropped, as fractions of the viewport. */
export interface PillPlace {
  x: number
  y: number
}

/** The viewer's own choices, kept in `localStorage`, not in the repo. */
export interface DevtoolsSettings {
  hidden: string[]
  order: string[]
  theme: Theme
  scale: number
  placement?: Placement
  height: number
  panel?: PanelFrame
  pill?: PillPlace
}

export const DEFAULT_SETTINGS: DevtoolsSettings = { hidden: [], order: [], theme: "system", scale: 1, height: 360 }

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)

function parseFrame(value: unknown): PanelFrame | undefined {
  if (typeof value !== "object" || value === null) return undefined
  const given = value as Record<string, unknown>
  if (given.dock === "bottom") return { dock: "bottom" }
  if (finite(given.x) && finite(given.y) && finite(given.width) && finite(given.height))
    return { x: given.x, y: given.y, width: given.width, height: given.height }
  return undefined
}

function parsePill(value: unknown): PillPlace | undefined {
  if (typeof value !== "object" || value === null) return undefined
  const { x, y } = value as Record<string, unknown>
  return finite(x) && finite(y) && x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : undefined
}

const names = (value: unknown): string[] | undefined =>
  Array.isArray(value) && value.every((item) => typeof item === "string") ? value : undefined

/** A missing or broken value, or a broken field, reads as the default. */
export function parseSettings(text: string | null): DevtoolsSettings {
  let value: unknown
  try {
    value = text === null ? undefined : JSON.parse(text)
  } catch {
    value = undefined
  }
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return { ...DEFAULT_SETTINGS, hidden: [], order: [] }
  const given = value as Record<string, unknown>
  const settings: DevtoolsSettings = {
    hidden: names(given.hidden) ?? [],
    order: names(given.order) ?? [],
    theme: THEMES.includes(given.theme as Theme) ? (given.theme as Theme) : DEFAULT_SETTINGS.theme,
    scale:
      typeof given.scale === "number" && given.scale >= MIN_SCALE && given.scale <= MAX_SCALE
        ? given.scale
        : DEFAULT_SETTINGS.scale,
    height:
      typeof given.height === "number" && Number.isFinite(given.height) && given.height > 0
        ? given.height
        : DEFAULT_SETTINGS.height,
  }
  if (PLACEMENTS.includes(given.placement as Placement)) settings.placement = given.placement as Placement
  const panel = parseFrame(given.panel)
  if (panel) settings.panel = panel
  const pill = parsePill(given.pill)
  if (pill) settings.pill = pill
  return settings
}

export function readSettings(): DevtoolsSettings {
  try {
    return parseSettings(globalThis.localStorage.getItem(SETTINGS_KEY))
  } catch {
    return parseSettings(null)
  }
}

export function writeSettings(settings: DevtoolsSettings): void {
  try {
    globalThis.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {}
}

/** `order` first, then the rest in registration order; `hidden` left out. */
export function orderTabs<T extends { name: string }>(
  tabs: readonly T[],
  settings: Pick<DevtoolsSettings, "hidden" | "order">,
): T[] {
  const ranked = [...tabs].sort(
    (a, b) => rank(settings.order, a.name) - rank(settings.order, b.name) || tabs.indexOf(a) - tabs.indexOf(b),
  )
  return ranked.filter((tab) => !settings.hidden.includes(tab.name))
}

const rank = (order: readonly string[], name: string): number => {
  const at = order.indexOf(name)
  return at < 0 ? order.length : at
}

export interface Viewport {
  width: number
  height: number
}

const between = (value: number, min: number, max: number): number => Math.round(Math.max(min, Math.min(value, max)))

/** The rectangle kept inside the viewport: at least 240 × 120 px (less when the viewport is smaller), whole in view. */
export function clampRect(rect: PanelRect, viewport: Viewport): PanelRect {
  const width = between(rect.width, Math.min(MIN_PANEL_WIDTH, viewport.width), viewport.width)
  const height = between(rect.height, Math.min(MIN_PANEL_HEIGHT, viewport.height), viewport.height)
  return {
    x: between(rect.x, 0, viewport.width - width),
    y: between(rect.y, 0, viewport.height - height),
    width,
    height,
  }
}

export type Edge = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw"

/** `start` moved by the pointer's travel `dx`, `dy` on `edge`: the opposite edge stays where it is, even when the minimum size stops the drag. */
export function resizeRect(start: PanelRect, edge: Edge, dx: number, dy: number, viewport: Viewport): PanelRect {
  const right = start.x + start.width
  const bottom = start.y + start.height
  let left = start.x
  let top = start.y
  let width = start.width
  let height = start.height
  if (edge.includes("w")) {
    left = between(start.x + dx, 0, right - Math.min(MIN_PANEL_WIDTH, right))
    width = right - left
  } else if (edge.includes("e"))
    width = between(start.width + dx, Math.min(MIN_PANEL_WIDTH, viewport.width - start.x), viewport.width - start.x)
  if (edge.includes("n")) {
    top = between(start.y + dy, 0, bottom - Math.min(MIN_PANEL_HEIGHT, bottom))
    height = bottom - top
  } else if (edge.includes("s"))
    height = between(
      start.height + dy,
      Math.min(MIN_PANEL_HEIGHT, viewport.height - start.y),
      viewport.height - start.y,
    )
  return { x: left, y: top, width, height }
}

/** Where the pill sits in px for the kept fractions, whole in view. */
export function pillPosition(place: PillPlace, size: Viewport, viewport: Viewport): { left: number; top: number } {
  return {
    left: between(place.x * viewport.width, 0, Math.max(0, viewport.width - size.width)),
    top: between(place.y * viewport.height, 0, Math.max(0, viewport.height - size.height)),
  }
}

export interface ViewState {
  open: boolean
  tab?: string
}

export const VIEW_KEY = "hamur:devtools:view"

export function parseView(text: string | null): ViewState {
  let value: unknown
  try {
    value = text === null ? undefined : JSON.parse(text)
  } catch {
    value = undefined
  }
  if (typeof value !== "object" || value === null) return { open: false }
  const given = value as Record<string, unknown>
  const view: ViewState = { open: given.open === true }
  if (typeof given.tab === "string" && /^[a-z][a-z0-9-]*$/.test(given.tab)) view.tab = given.tab
  return view
}

export function readView(): ViewState {
  try {
    return parseView(globalThis.sessionStorage.getItem(VIEW_KEY))
  } catch {
    return { open: false }
  }
}

export function writeView(view: ViewState): void {
  try {
    globalThis.sessionStorage.setItem(VIEW_KEY, JSON.stringify(view))
  } catch {}
}
