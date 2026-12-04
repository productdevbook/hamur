import { afterEach, expect, test } from "bun:test"
import {
  clampRect,
  DEFAULT_SETTINGS,
  isDocked,
  orderTabs,
  parseSettings,
  parseView,
  pillPosition,
  readSettings,
  readView,
  resizeRect,
  SETTINGS_KEY,
  VIEW_KEY,
  writeSettings,
  writeView,
} from "./settings.ts"

const saved = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
afterEach(() => {
  if (saved) Object.defineProperty(globalThis, "localStorage", saved)
  else delete (globalThis as { localStorage?: unknown }).localStorage
})

function storage(items: Record<string, string> = {}): Record<string, string> {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => items[key] ?? null,
      setItem: (key: string, value: string) => void (items[key] = value),
    },
  })
  return items
}

test("a missing or broken value reads as the defaults; a broken field as its default", () => {
  for (const text of [null, "", "{", "[]", "3"]) expect(parseSettings(text)).toEqual(DEFAULT_SETTINGS)
  expect(
    parseSettings(
      JSON.stringify({ hidden: ["seo"], order: [1], theme: "dark", scale: 9, placement: "top-left", height: 500 }),
    ),
  ).toEqual({ hidden: ["seo"], order: [], theme: "dark", scale: 1, placement: "top-left", height: 500 })
  expect(parseSettings(JSON.stringify({ theme: "blue", placement: "middle" }))).toEqual(DEFAULT_SETTINGS)
})

test("settings round-trip under hamur:devtools, and a throwing localStorage gives the defaults and no error", () => {
  const items = storage()
  writeSettings({ ...DEFAULT_SETTINGS, theme: "light", scale: 1.25 })
  expect(JSON.parse(items[SETTINGS_KEY]!)).toMatchObject({ theme: "light", scale: 1.25 })
  expect(readSettings()).toMatchObject({ theme: "light", scale: 1.25 })
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get: () => {
      throw new Error("blocked")
    },
  })
  expect(readSettings()).toEqual(DEFAULT_SETTINGS)
  expect(() => writeSettings(DEFAULT_SETTINGS)).not.toThrow()
})

test("tabs follow the saved order, then registration order, without the hidden ones", () => {
  const tabs = ["overview", "pages", "payload", "seo"].map((name) => ({ name }))
  expect(orderTabs(tabs, { order: ["seo", "pages"], hidden: ["payload"] }).map((tab) => tab.name)).toEqual([
    "seo",
    "pages",
    "overview",
  ])
})

const VIEWPORT = { width: 1000, height: 800 }

test("the kept panel frame is a dock or four finite numbers, and a broken one is left out", () => {
  expect(parseSettings(JSON.stringify({ panel: { dock: "bottom" } })).panel).toEqual({ dock: "bottom" })
  expect(parseSettings(JSON.stringify({ panel: { x: 10, y: 20, width: 300, height: 200 } })).panel).toEqual({
    x: 10,
    y: 20,
    width: 300,
    height: 200,
  })
  for (const panel of [
    { dock: "top" },
    { x: 1, y: 2, width: 3 },
    { x: "1", y: 2, width: 3, height: 4 },
    { x: null, y: 2, width: 3, height: 4 },
    [],
    5,
    null,
  ])
    expect(parseSettings(JSON.stringify({ panel })).panel).toBeUndefined()
  expect(isDocked(undefined)).toBe(true)
  expect(isDocked({ dock: "bottom" })).toBe(true)
  expect(isDocked({ x: 0, y: 0, width: 300, height: 200 })).toBe(false)
})

test("the kept pill place is two fractions between 0 and 1, and a broken one is left out", () => {
  expect(parseSettings(JSON.stringify({ pill: { x: 0.25, y: 1 } })).pill).toEqual({ x: 0.25, y: 1 })
  for (const pill of [{ x: 1.5, y: 0.5 }, { x: -0.1, y: 0.5 }, { x: 0.5 }, { x: "0.5", y: 0.5 }, [], null])
    expect(parseSettings(JSON.stringify({ pill })).pill).toBeUndefined()
  expect(
    parseSettings(JSON.stringify({ panel: { dock: "bottom" }, pill: { x: 0.1, y: 0.2 }, theme: "dark" })),
  ).toMatchObject({ theme: "dark", panel: { dock: "bottom" }, pill: { x: 0.1, y: 0.2 } })
})

test("a frame is clamped into the viewport with a minimum of 240 by 120 px", () => {
  expect(clampRect({ x: 10, y: 20, width: 300, height: 200 }, VIEWPORT)).toEqual({
    x: 10,
    y: 20,
    width: 300,
    height: 200,
  })
  expect(clampRect({ x: 10, y: 20, width: 50, height: 10 }, VIEWPORT)).toEqual({
    x: 10,
    y: 20,
    width: 240,
    height: 120,
  })
  expect(clampRect({ x: 900, y: 790, width: 300, height: 200 }, VIEWPORT)).toEqual({
    x: 700,
    y: 600,
    width: 300,
    height: 200,
  })
  expect(clampRect({ x: -50, y: -9, width: 5000, height: 5000 }, VIEWPORT)).toEqual({
    x: 0,
    y: 0,
    width: 1000,
    height: 800,
  })
  expect(clampRect({ x: 0, y: 0, width: 600, height: 400 }, { width: 200, height: 100 })).toEqual({
    x: 0,
    y: 0,
    width: 200,
    height: 100,
  })
})

test("a resize moves the dragged edge, keeps the opposite one and stops at the minimum size", () => {
  const start = { x: 100, y: 100, width: 400, height: 300 }
  expect(resizeRect(start, "e", 50, 0, VIEWPORT)).toEqual({ x: 100, y: 100, width: 450, height: 300 })
  expect(resizeRect(start, "w", -40, 0, VIEWPORT)).toEqual({ x: 60, y: 100, width: 440, height: 300 })
  expect(resizeRect(start, "n", 0, 30, VIEWPORT)).toEqual({ x: 100, y: 130, width: 400, height: 270 })
  expect(resizeRect(start, "se", 20, 10, VIEWPORT)).toEqual({ x: 100, y: 100, width: 420, height: 310 })
  expect(resizeRect(start, "nw", 20, 20, VIEWPORT)).toEqual({ x: 120, y: 120, width: 380, height: 280 })
  expect(resizeRect(start, "w", 400, 0, VIEWPORT)).toEqual({ x: 260, y: 100, width: 240, height: 300 })
  expect(resizeRect(start, "n", 0, 900, VIEWPORT)).toEqual({ x: 100, y: 280, width: 400, height: 120 })
  expect(resizeRect(start, "e", 9000, 0, VIEWPORT)).toEqual({ x: 100, y: 100, width: 900, height: 300 })
  expect(resizeRect(start, "s", 0, 9000, VIEWPORT)).toEqual({ x: 100, y: 100, width: 400, height: 700 })
  expect(resizeRect(start, "w", -9000, 0, VIEWPORT)).toEqual({ x: 0, y: 100, width: 500, height: 300 })
})

test("the pill's fractions give a place that keeps it whole in the viewport", () => {
  const size = { width: 100, height: 40 }
  expect(pillPosition({ x: 0.5, y: 0.5 }, size, VIEWPORT)).toEqual({ left: 500, top: 400 })
  expect(pillPosition({ x: 1, y: 1 }, size, VIEWPORT)).toEqual({ left: 900, top: 760 })
  expect(pillPosition({ x: 0, y: 0 }, size, { width: 80, height: 30 })).toEqual({ left: 0, top: 0 })
})

test("the view state is read from sessionStorage and a broken one is closed", () => {
  expect(parseView(null)).toEqual({ open: false })
  for (const text of ["", "{", "[]", "3", '{"open":"yes"}']) expect(parseView(text)).toEqual({ open: false })
  expect(parseView('{"open":true,"tab":"seo"}')).toEqual({ open: true, tab: "seo" })
  expect(parseView('{"open":true,"tab":"../x"}')).toEqual({ open: true })
  const items: Record<string, string> = {}
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => items[key] ?? null,
      setItem: (key: string, value: string) => void (items[key] = value),
    },
  })
  writeView({ open: true, tab: "pages" })
  expect(JSON.parse(items[VIEW_KEY]!)).toEqual({ open: true, tab: "pages" })
  expect(readView()).toEqual({ open: true, tab: "pages" })
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    get: () => {
      throw new Error("blocked")
    },
  })
  expect(readView()).toEqual({ open: false })
  expect(() => writeView({ open: false })).not.toThrow()
  delete (globalThis as { sessionStorage?: unknown }).sessionStorage
})
