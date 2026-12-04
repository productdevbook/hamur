/// <reference path="../env.d.ts" />
import { ISLAND_ELEMENT } from "hamur/adapter"
import { defineDevtoolsApp } from "hamur/app"
import { baseURL } from "#hamur/devtools/config"
import { describeIsland, nearestLocation } from "../locator.ts"
import { editorEndpoint, openInEditor } from "../open-in-editor.ts"

const TOOLBAR = "hamur-devtools"
const OUTLINE =
  "position:fixed;box-sizing:border-box;pointer-events:none;border:2px solid #7c5cff;background:rgba(124,92,255,.14)"
const LABEL =
  "position:absolute;left:-2px;padding:2px 6px;border-radius:4px;background:#7c5cff;color:#fff;font:11px/16px ui-monospace,monospace;white-space:nowrap"
const BAR =
  "position:fixed;left:12px;top:12px;display:flex;gap:4px;padding:4px;border-radius:8px;background:#161622;pointer-events:auto;font:12px system-ui,sans-serif"
const BUTTON =
  "padding:4px 8px;border:0;border-radius:5px;background:transparent;color:#fff;font:inherit;cursor:pointer"

type Mode = "element" | "islands"

function rectOf(element: Element): DOMRect {
  const rect = element.getBoundingClientRect()
  return rect.width === 0 && rect.height === 0 && element.firstElementChild
    ? element.firstElementChild.getBoundingClientRect()
    : rect
}

function outline(element: Element, text: string, data: Record<string, string>): HTMLElement {
  const rect = rectOf(element)
  const box = document.createElement("div")
  box.style.cssText = `${OUTLINE};left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`
  Object.assign(box.dataset, data)
  const label = document.createElement("span")
  label.style.cssText = `${LABEL};top:${rect.top < 22 ? 0 : -22}px`
  label.textContent = text
  box.append(label)
  return box
}

/** Outlines the element under the pointer with its component file and opens it on click; the island view outlines every island. */
export default defineDevtoolsApp({
  init(canvas) {
    const endpoint = editorEndpoint(baseURL)
    const layer = document.createElement("div")
    const bar = document.createElement("div")
    bar.style.cssText = BAR
    const buttons = new Map<Mode, HTMLButtonElement>()
    for (const [mode, text] of [
      ["element", "Elements"],
      ["islands", "Islands"],
    ] as const) {
      const button = document.createElement("button")
      button.type = "button"
      button.textContent = text
      button.dataset.mode = mode
      button.style.cssText = BUTTON
      button.addEventListener("click", () => select(mode))
      buttons.set(mode, button)
      bar.append(button)
    }
    canvas.append(layer, bar)

    let mode: Mode = "element"
    let hovered: Element | undefined
    let timer: ReturnType<typeof setInterval> | undefined

    const draw = () => {
      if (mode === "element") {
        const found = nearestLocation(hovered ?? null)
        layer.replaceChildren(
          ...(found
            ? [
                outline(found.element, `${found.location.file}:${found.location.line}`, {
                  file: found.location.file,
                  line: String(found.location.line),
                  column: String(found.location.column),
                }),
              ]
            : []),
        )
        return
      }
      layer.replaceChildren(
        ...[...document.querySelectorAll(ISLAND_ELEMENT)].map((island) => {
          const { name, directive } = describeIsland(island.getAttribute("component"), island.getAttribute("on"))
          return outline(island, `${name} · ${directive}`, { island: name, directive })
        }),
      )
    }

    function select(next: Mode): void {
      mode = next
      hovered = undefined
      for (const [name, button] of buttons) {
        button.ariaPressed = String(name === next)
        button.style.background = name === next ? "#7c5cff" : "transparent"
      }
      clearInterval(timer)
      timer = next === "islands" ? setInterval(draw, 500) : undefined
      draw()
    }

    const inside = (event: Event) => (event.target as Element | null)?.closest?.(TOOLBAR) != null
    const move = (event: PointerEvent) => {
      if (mode !== "element" || inside(event)) return
      hovered = event.target as Element
      draw()
    }
    const click = (event: MouseEvent) => {
      if (mode !== "element" || inside(event)) return
      const found = nearestLocation(event.target as Element)
      if (!found) return
      event.preventDefault()
      event.stopImmediatePropagation()
      void openInEditor(endpoint, found.location.file, found.location.line, found.location.column)
    }
    const redraw = () => draw()
    document.addEventListener("pointermove", move, true)
    document.addEventListener("click", click, true)
    window.addEventListener("scroll", redraw, true)
    window.addEventListener("resize", redraw)
    select("element")

    return () => {
      clearInterval(timer)
      document.removeEventListener("pointermove", move, true)
      document.removeEventListener("click", click, true)
      window.removeEventListener("scroll", redraw, true)
      window.removeEventListener("resize", redraw)
    }
  },
})
