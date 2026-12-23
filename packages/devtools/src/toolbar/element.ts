import type { DevtoolsApp, DevtoolsPage } from "hamur/app"
import { DEVTOOLS_HOOK } from "hamur/adapter/dev"
import { serveBridge } from "../bridge.ts"
import { hamurMark } from "../mark.ts"
import {
  clampRect,
  isDocked,
  pillPosition,
  readSettings,
  readView,
  resizeRect,
  SETTINGS_KEY,
  writeSettings,
  writeView,
  type Edge,
  type PanelRect,
  type Placement,
} from "../panel/settings.ts"
import { startView, viewContext } from "../view-context.ts"
import { isTyping, matchesShortcut, parseShortcut } from "./shortcut.ts"
import { TOOLBAR_CSS } from "./style.ts"

export const TOOLBAR_TAG = "hamur-devtools"

export interface ToolbarApp {
  name: string
  title: string
  icon: string
  load: () => Promise<{ default: DevtoolsApp }>
}

export interface ToolbarConfig {
  baseURL: string
  shortcut: string | false
  placement: Placement
  apps: ToolbarApp[]
}

export interface ToolbarControl {
  open(tab?: string): void
  close(): void
  /** The frame as a rectangle in px, whether docked or floating. */
  rect(): PanelRect
  /** Puts the frame at `rect` (kept inside the viewport); `commit` keeps it in the settings. */
  place(rect: PanelRect, commit: boolean): void
  dock(): void
}

type PageHook = DevtoolsPage & { toolbar?: ToolbarControl }

const MIN_HEIGHT = 120
const DRAG_THRESHOLD = 4

const GRIPS: Array<[Edge, string]> = [
  ["n", "-top-1 left-0 right-0 h-2 cursor-ns-resize"],
  ["s", "-bottom-1 left-0 right-0 h-2 cursor-ns-resize"],
  ["w", "-left-1 top-0 bottom-0 w-2 cursor-ew-resize"],
  ["e", "-right-1 top-0 bottom-0 w-2 cursor-ew-resize"],
  ["nw", "-top-1 -left-1 size-3 cursor-nwse-resize"],
  ["ne", "-top-1 -right-1 size-3 cursor-nesw-resize"],
  ["sw", "-bottom-1 -left-1 size-3 cursor-nesw-resize"],
  ["se", "-bottom-1 -right-1 size-3 cursor-nwse-resize"],
]

const viewport = () => ({ width: window.innerWidth, height: window.innerHeight })

const clampHeight = (height: number): number =>
  Math.round(Math.max(MIN_HEIGHT, Math.min(height, window.innerHeight - 48)))

const PILL =
  "fixed flex items-center gap-0.5 h-10 px-1 rounded-xl bg-raised shadow-pop text-fg text-sm font-sans whitespace-nowrap"
const BUTTON =
  "inline-flex items-center justify-center gap-1 min-w-8 h-8 px-1.5 rounded-lg bg-transparent cursor-pointer hover:bg-hover hover:text-fg focus-visible:outline-accent"

/** Where the pill sits: a `bottom-*` placement moves above the panel while it is open. */
function placementClasses(placement: Placement, open: boolean): string {
  const [edge, side] = placement.split("-") as ["top" | "bottom", "left" | "right" | "center"]
  const vertical = edge === "top" ? "top-3" : open ? "bottom-[calc(var(--panel-height)+12px)]" : "bottom-3"
  return `${vertical} ${side === "left" ? "left-3" : side === "right" ? "right-3" : "left-1/2 -translate-x-1/2"}`
}

/** Everything the toolbar draws lives in its shadow root, so the app's DOM outside the element is unchanged. */
class DevtoolsToolbar extends HTMLElement {
  static config: ToolbarConfig
  #root: HTMLDivElement
  #pill: HTMLDivElement
  #button: HTMLButtonElement
  #panel: HTMLDivElement
  #frame: HTMLIFrameElement | undefined
  #live: PanelRect | undefined

  constructor() {
    super()
    const shadow = this.attachShadow({ mode: "open" })
    shadow.innerHTML = `<style>${TOOLBAR_CSS}</style><div data-root><div data-panel class="fixed bg-app shadow-panel" hidden></div><div data-pill class="${PILL}"><button type="button" data-hamur class="${BUTTON} text-fg aria-expanded:bg-active aria-expanded:text-accent" title="Hamur devtools" aria-label="Hamur devtools" aria-expanded="false">${hamurMark(20)}</button><span data-badge class="inline-flex items-center h-8 px-1.5 text-fg-2 text-sm whitespace-nowrap" hidden></span></div></div>`
    this.#root = shadow.querySelector("[data-root]")!
    this.#pill = shadow.querySelector("[data-pill]")!
    this.#button = shadow.querySelector("[data-hamur]")!
    this.#panel = shadow.querySelector("[data-panel]")!
    this.#button.addEventListener("click", () => this.toggle())
    this.#showBadge(shadow.querySelector("[data-badge]")!)
    for (const [edge, classes] of GRIPS) {
      const grip = document.createElement("div")
      grip.className = `absolute touch-none ${classes}`
      grip.dataset.grip = edge
      this.#panel.append(grip)
      this.#resizable(grip, edge)
    }
    this.#draggable(this.#pill)
    for (const app of DevtoolsToolbar.config.apps) this.#addApp(app)
    this.apply()
  }

  /** The render-mode badge text of the core, `<route name> · <mode>`, which the page hook keeps current. */
  #showBadge(badge: HTMLElement): void {
    const page = (window as unknown as Record<string, PageHook | undefined>)[DEVTOOLS_HOOK]
    const show = (text: string) => {
      badge.textContent = text
      badge.hidden = text === ""
    }
    show(page?.badge() ?? "")
    page?.on("badge", (text) => show(String(text)))
  }

  /** A button per devtools app; a click starts it on its canvas, the next one tears it down. */
  #addApp(app: ToolbarApp): void {
    const button = document.createElement("button")
    button.type = "button"
    button.className = `${BUTTON} text-fg-2 aria-pressed:bg-active aria-pressed:text-accent data-[failed]:text-red`
    button.title = app.title
    button.ariaLabel = app.title
    button.ariaPressed = "false"
    button.dataset.app = app.name
    const icon = document.createElement("span")
    icon.className = "inline-flex"
    if (app.icon.trimStart().startsWith("<svg")) icon.innerHTML = app.icon
    else icon.textContent = app.icon
    const badge = document.createElement("span")
    badge.className = "inline-flex items-center h-4 px-1.5 rounded bg-accent/10 text-accent text-2xs font-medium"
    badge.dataset.badge = ""
    badge.hidden = true
    button.append(icon, badge)
    this.#pill.append(button)
    const canvas = document.createElement("div")
    canvas.className = "fixed inset-0 pointer-events-none"
    canvas.dataset.app = app.name
    this.#root.append(canvas)
    const setBadge = (text: string | undefined) => {
      badge.hidden = text === undefined
      badge.textContent = text ?? ""
    }
    let running: Promise<(() => void) | undefined> | undefined
    button.addEventListener("click", () => {
      if (running) {
        const stopping = running
        running = undefined
        button.ariaPressed = "false"
        void stopping.then((stop) => {
          stop?.()
          setBadge(undefined)
          canvas.replaceChildren()
          canvas.style.pointerEvents = ""
        })
        return
      }
      button.ariaPressed = "true"
      delete button.dataset.failed
      const page = (window as unknown as Record<string, PageHook | undefined>)[DEVTOOLS_HOOK]
      const run: Promise<(() => void) | undefined> = startView(
        app.load,
        canvas,
        viewContext(DevtoolsToolbar.config.baseURL, page, setBadge),
      ).catch((error: unknown) => {
        if (running === run) {
          button.dataset.failed = ""
          button.ariaPressed = "false"
          running = undefined
        }
        console.error(
          `[hamur] devtools app ${JSON.stringify(app.name)} failed: ${error instanceof Error ? error.message : String(error)}`,
        )
        return undefined
      })
      running = run
    })
  }

  get isOpen(): boolean {
    return !this.#panel.hidden
  }

  /** Reads the settings again: the panel writes them from its own document. */
  apply(): void {
    const settings = readSettings()
    this.#pill.dataset.placement = settings.placement ?? DevtoolsToolbar.config.placement
    this.#layout()
  }

  /** The frame's rectangle in px: docked at the bottom edge with the kept height, or the kept rectangle inside the viewport. */
  rect(): PanelRect {
    const settings = readSettings()
    if (this.#live) return this.#live
    if (isDocked(settings.panel)) {
      const height = clampHeight(settings.height)
      return { x: 0, y: window.innerHeight - height, width: window.innerWidth, height }
    }
    return clampRect(settings.panel, viewport())
  }

  #layout(): void {
    const settings = readSettings()
    const style = this.#panel.style
    if (isDocked(settings.panel) && !this.#live) {
      const height = clampHeight(settings.height)
      this.#root.style.setProperty("--panel-height", `${height}px`)
      style.setProperty("left", "0")
      style.setProperty("top", "auto")
      style.setProperty("bottom", "0")
      style.setProperty("width", "100%")
      style.setProperty("height", `${height}px`)
    } else {
      const rect = this.rect()
      style.setProperty("left", `${rect.x}px`)
      style.setProperty("top", `${rect.y}px`)
      style.setProperty("bottom", "auto")
      style.setProperty("width", `${rect.width}px`)
      style.setProperty("height", `${rect.height}px`)
    }
    this.#place()
  }

  place(rect: PanelRect, commit: boolean): void {
    const next = clampRect(rect, viewport())
    if (commit) {
      this.#live = undefined
      writeSettings({ ...readSettings(), panel: next })
    } else this.#live = next
    this.#layout()
  }

  dock(): void {
    this.#live = undefined
    writeSettings({ ...readSettings(), panel: { dock: "bottom" } })
    this.#layout()
  }

  #place(): void {
    const settings = readSettings()
    if (settings.pill) {
      this.#pill.className = PILL
      const box = this.#pill.getBoundingClientRect()
      const { left, top } = pillPosition(settings.pill, box, viewport())
      this.#pill.style.setProperty("left", `${left}px`)
      this.#pill.style.setProperty("top", `${top}px`)
      return
    }
    this.#pill.style.removeProperty("left")
    this.#pill.style.removeProperty("top")
    this.#pill.className = `${PILL} ${placementClasses(this.#pill.dataset.placement as Placement, this.isOpen && isDocked(settings.panel) && !this.#live)}`
  }

  open(tab?: string): void {
    const view = readView()
    const shown = tab ?? (this.#frame ? undefined : view.tab)
    const src = `${DevtoolsToolbar.config.baseURL}_hamur/devtools/${shown ? `#/${shown}` : ""}`
    const kept = shown ?? view.tab
    writeView(kept === undefined ? { open: true } : { open: true, tab: kept })
    if (!this.#frame) {
      this.#frame = document.createElement("iframe")
      this.#frame.title = "Hamur devtools"
      this.#frame.className = "block w-full h-full border-0"
      this.#frame.src = src
      this.#panel.append(this.#frame)
    } else if (tab) this.#frame.contentWindow?.location.replace(src)
    this.#panel.hidden = false
    this.#button.setAttribute("aria-expanded", "true")
    this.#layout()
  }

  close(): void {
    writeView({ ...readView(), open: false })
    this.#panel.hidden = true
    this.#button.setAttribute("aria-expanded", "false")
    this.#layout()
  }

  toggle(): void {
    if (this.isOpen) this.close()
    else this.open()
  }

  #resizable(grip: HTMLElement, edge: Edge): void {
    grip.addEventListener("pointerdown", (down) => {
      if (down.button !== 0) return
      grip.setPointerCapture(down.pointerId)
      this.#frame?.classList.add("pointer-events-none")
      const docked = isDocked(readSettings().panel)
      const start = this.rect()
      const dockedHeight = (event: PointerEvent) => clampHeight(start.height - (event.clientY - down.clientY))
      const move = (event: PointerEvent) => {
        if (docked && edge === "n") {
          const height = dockedHeight(event)
          this.#root.style.setProperty("--panel-height", `${height}px`)
          this.#panel.style.setProperty("height", `${height}px`)
          this.#place()
        } else
          this.place(
            resizeRect(start, edge, event.clientX - down.clientX, event.clientY - down.clientY, viewport()),
            false,
          )
      }
      const up = (event: PointerEvent) => {
        grip.removeEventListener("pointermove", move)
        grip.removeEventListener("pointerup", up)
        this.#frame?.classList.remove("pointer-events-none")
        if (docked && edge === "n") writeSettings({ ...readSettings(), height: dockedHeight(event) })
        else
          this.place(
            resizeRect(start, edge, event.clientX - down.clientX, event.clientY - down.clientY, viewport()),
            true,
          )
      }
      grip.addEventListener("pointermove", move)
      grip.addEventListener("pointerup", up)
    })
  }

  /** A drag of 4 px or more moves the pill and keeps its place as fractions of the viewport; a shorter one is the click it was. */
  #draggable(pill: HTMLElement): void {
    let moved = false
    pill.addEventListener(
      "click",
      (event) => {
        if (!moved) return
        moved = false
        event.stopPropagation()
        event.preventDefault()
      },
      true,
    )
    pill.addEventListener("pointerdown", (down) => {
      if (down.button !== 0) return
      const box = pill.getBoundingClientRect()
      let dragging = false
      moved = false
      const at = (event: PointerEvent) => {
        const left = Math.max(0, Math.min(box.left + event.clientX - down.clientX, window.innerWidth - box.width))
        const top = Math.max(0, Math.min(box.top + event.clientY - down.clientY, window.innerHeight - box.height))
        return { left, top }
      }
      const move = (event: PointerEvent) => {
        if (!dragging) {
          if (Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < DRAG_THRESHOLD) return
          dragging = true
          pill.setPointerCapture(down.pointerId)
          this.#frame?.classList.add("pointer-events-none")
          pill.className = PILL
        }
        const { left, top } = at(event)
        pill.style.setProperty("left", `${left}px`)
        pill.style.setProperty("top", `${top}px`)
      }
      const up = (event: PointerEvent) => {
        window.removeEventListener("pointermove", move)
        window.removeEventListener("pointerup", up)
        window.removeEventListener("pointercancel", up)
        if (!dragging) return
        this.#frame?.classList.remove("pointer-events-none")
        moved = true
        setTimeout(() => (moved = false), 0)
        const { left, top } = at(event)
        writeSettings({ ...readSettings(), pill: { x: left / window.innerWidth, y: top / window.innerHeight } })
        this.#place()
      }
      window.addEventListener("pointermove", move)
      window.addEventListener("pointerup", up)
      window.addEventListener("pointercancel", up)
    })
  }
}

/** Defines `<hamur-devtools>`, appends one to `body` and puts it back when the app replaces the body's children. */
export function mountToolbar(config: ToolbarConfig): void {
  if (document.querySelector(TOOLBAR_TAG)) return
  DevtoolsToolbar.config = config
  if (!customElements.get(TOOLBAR_TAG)) customElements.define(TOOLBAR_TAG, DevtoolsToolbar)
  const toolbar = document.createElement(TOOLBAR_TAG) as DevtoolsToolbar
  document.body.append(toolbar)

  const keep = () => {
    if (toolbar.parentNode !== document.body) document.body.append(toolbar)
    bodyObserver.disconnect()
    bodyObserver.observe(document.body, { childList: true })
  }
  const bodyObserver = new MutationObserver(keep)
  bodyObserver.observe(document.body, { childList: true })
  new MutationObserver(keep).observe(document.documentElement, { childList: true })

  const shortcut = config.shortcut === false ? undefined : parseShortcut(config.shortcut)
  if (shortcut) {
    window.addEventListener(
      "keydown",
      (event) => {
        if (!matchesShortcut(event, shortcut) || isTyping(event)) return
        event.preventDefault()
        toolbar.toggle()
      },
      true,
    )
  }
  window.addEventListener("storage", (event) => {
    if (event.key === SETTINGS_KEY || event.key === null) toolbar.apply()
  })
  window.addEventListener("resize", () => toolbar.apply())

  const hook = (window as unknown as Record<string, PageHook | undefined>)[DEVTOOLS_HOOK]
  if (hook) {
    hook.toolbar = {
      open: (tab) => toolbar.open(tab),
      close: () => toolbar.close(),
      rect: () => toolbar.rect(),
      place: (rect, commit) => toolbar.place(rect, commit),
      dock: () => toolbar.dock(),
    }
    serveBridge(hook)
  }
  const view = readView()
  if (view.open) toolbar.open(view.tab)
}
