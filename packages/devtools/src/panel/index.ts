/// <reference path="../env.d.ts" />
import type { DevtoolsPage } from "hamur/app"
import { DEVTOOLS_HOOK } from "hamur/adapter/dev"
import { views } from "#hamur/devtools-views"
import { connectBridge, OWN_WINDOW } from "../bridge.ts"
import { SETTINGS_ICON } from "../icons.ts"
import type { ToolbarControl } from "../toolbar/element.ts"
import { isTyping, matchesShortcut, parseShortcut } from "../toolbar/shortcut.ts"
import { onDevtoolsEvent, startView, viewContext } from "../view-context.ts"
import { PANEL_CONFIG_ID, type PanelConfig } from "./document.ts"
import { groupTabs } from "./groups.ts"
import {
  MAX_SCALE,
  MIN_SCALE,
  PLACEMENTS,
  readSettings,
  readView,
  THEMES,
  writeSettings,
  writeView,
  type DevtoolsSettings,
} from "./settings.ts"
import { element, UI } from "./ui.ts"

interface PanelTab {
  name: string
  title: string
  icon: string
  view: { type: "iframe"; src: string } | { type: "module" }
  module: string
}

const config = JSON.parse(document.getElementById(PANEL_CONFIG_ID)!.textContent!) as PanelConfig
const nav = document.querySelector<HTMLElement>("[data-tabs]")!
const content = document.querySelector<HTMLElement>("[data-content]")!
const settingsButton = document.querySelector<HTMLButtonElement>("[data-settings]")!
const framed = window.parent !== window
const own = !framed && window.name === OWN_WINDOW
let bridged: DevtoolsPage | undefined
let settings = readSettings()
let tabs: PanelTab[] = []
const badges = new Map<string, string>()
let mounted: { name: string; stop?: () => void; count?: HTMLElement } | undefined

const NEEDS_PAGE_DOCUMENT = new Set(["timeline", "audit", "seo"])

const toolbarOf = (): ToolbarControl | undefined =>
  framed
    ? (window.parent as unknown as Record<string, { toolbar?: ToolbarControl } | undefined>)[DEVTOOLS_HOOK]?.toolbar
    : undefined

const ITEM =
  "flex-none flex items-center gap-2 h-7 px-2 rounded-md no-underline text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
const SETTINGS_BUTTON =
  "inline-flex items-center justify-center size-7 border-0 rounded-md cursor-pointer hover:bg-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"

function iconOf(icon: string, className: string): HTMLElement {
  const span = element("span", { className })
  if (icon.trimStart().startsWith("<svg")) span.innerHTML = icon
  else
    span.append(element("span", { className: "inline-flex justify-center w-4 font-mono text-2xs leading-none" }, icon))
  return span
}

function applySettings(): void {
  const root = document.documentElement
  if (settings.theme === "system") delete root.dataset.theme
  else root.dataset.theme = settings.theme
  root.style.fontSize = `${16 * settings.scale}px`
}

function save(next: DevtoolsSettings): void {
  settings = next
  writeSettings(settings)
  applySettings()
  render()
}

const current = (): string | undefined => location.hash.match(/^#\/([a-z][a-z0-9-]*)/)?.[1]

const shownTabs = (): PanelTab[] => groupTabs(tabs, settings).flatMap((entry) => entry.tabs)

function selectedTab(): PanelTab | undefined {
  const shown = shownTabs()
  return shown.find((tab) => tab.name === current()) ?? shown.find((tab) => tab.name === "overview") ?? shown[0]
}

function renderNav(): void {
  const selected = current() === "settings" ? undefined : selectedTab()
  nav.replaceChildren(
    ...groupTabs(tabs, settings).flatMap(({ group, tabs: grouped }, index) => [
      element(
        "div",
        { className: `flex-none px-2.5 ${index ? "pt-3.5" : "pt-1"} pb-1 text-xs font-medium text-fg-4` },
        group,
      ),
      ...grouped.map((tab) => {
        const on = tab === selected
        const badge = badges.get(tab.name)
        return element(
          "a",
          {
            href: `#/${tab.name}`,
            className: `${ITEM} ${on ? "bg-active text-fg" : "text-side hover:bg-hover hover:text-fg"}`,
            ...(on ? { ariaCurrent: "page" } : {}),
          },
          iconOf(tab.icon, `inline-flex flex-none ${on ? "text-fg" : "text-side-icon"}`),
          element("span", { className: "flex-1 min-w-0 truncate" }, tab.title),
          ...(badge === undefined ? [] : [element("span", { className: "text-xs text-fg-4 tabular-nums" }, badge)]),
        )
      }),
    ]),
  )
  settingsButton.className = `${SETTINGS_BUTTON} ${current() === "settings" ? "bg-active text-fg" : "bg-transparent text-side-icon"}`
  if (mounted?.count) mounted.count.textContent = badges.get(mounted.name) ?? ""
}

/** The page header of the boards: icon, title and the tab's badge as its count, above the body that scrolls. */
function header(icon: string, title: string): { node: HTMLElement; count: HTMLElement } {
  const count = element("span", { className: "text-xs text-fg-4 tabular-nums" })
  const node = element(
    "header",
    { className: "flex-none flex items-center gap-2.5 h-11 pl-4 pr-3 border-b border-line" },
    iconOf(icon, "inline-flex flex-none text-fg-3"),
    element("h1", { className: "m-0 text-sm font-medium text-fg" }, title),
    count,
  )
  node.dataset.drag = ""
  return { node, count }
}

function unmount(): void {
  if (!mounted) return
  mounted.stop?.()
  const { name } = mounted
  mounted = undefined
  if (badges.delete(name)) renderNav()
}

function setBadge(name: string, text: string | undefined): void {
  if (text === undefined) badges.delete(name)
  else badges.set(name, String(text))
  renderNav()
}

const failure = (text: string): HTMLElement => element("pre", { className: UI.error }, text)

function mountView(tab: PanelTab): void {
  const top = header(tab.icon, tab.title)
  const canvas = element("div", { className: "flex-1 min-h-0 overflow-auto" })
  canvas.dataset.view = tab.name
  content.replaceChildren(top.node, canvas)
  const entry: { name: string; stop?: () => void; count?: HTMLElement } = { name: tab.name, count: top.count }
  mounted = entry
  const failed = (error: unknown) => {
    if (mounted === entry)
      canvas.replaceChildren(
        failure(`Tab ${JSON.stringify(tab.name)} failed: ${error instanceof Error ? error.message : String(error)}`),
      )
  }
  const load = Object.hasOwn(views, tab.name) ? views[tab.name] : undefined
  if (!load) return failed(new Error("its view is not in the panel build"))
  const page = framed ? (window.parent as unknown as Record<string, DevtoolsPage | undefined>)[DEVTOOLS_HOOK] : bridged
  startView(
    load,
    canvas,
    viewContext(config.baseURL, page, (text) => {
      if (mounted === entry) setBadge(tab.name, text)
    }),
  ).then((stop) => {
    if (mounted === entry) entry.stop = stop
    else stop()
  }, failed)
}

function render(): void {
  renderNav()
  if (current() === "settings") {
    unmount()
    return renderSettings()
  }
  const selected = selectedTab()
  if (selected && mounted?.name === selected.name) return
  unmount()
  if (!selected)
    return void content.replaceChildren(element("p", { className: UI.notice }, "No devtools tabs are registered."))
  if (own && NEEDS_PAGE_DOCUMENT.has(selected.name)) {
    const top = header(selected.icon, selected.title)
    mounted = { name: selected.name, count: top.count }
    content.replaceChildren(top.node, element("p", { className: UI.notice }, "Open the panel in the page for this tab"))
  } else if (selected.view.type === "iframe") {
    const top = header(selected.icon, selected.title)
    mounted = { name: selected.name, count: top.count }
    content.replaceChildren(
      top.node,
      element("iframe", {
        src: selected.view.src,
        title: selected.title,
        className: "block flex-1 min-h-0 w-full border-0",
      }),
    )
  } else mountView(selected)
}

function renderSettings(): void {
  const row = (label: string, ...value: (Node | string)[]) =>
    element(
      "label",
      { className: UI.row },
      element("span", { className: UI.rowKey }, label),
      element("span", { className: UI.rowValue }, ...value),
    )
  const choice = <T extends string>(
    legend: string,
    values: readonly T[],
    value: T | undefined,
    change: (value: T | undefined) => void,
    unset?: string,
  ) => {
    const select: HTMLSelectElement = element(
      "select",
      { className: UI.field },
      ...(unset === undefined ? [] : [element("option", { value: "", selected: value === undefined }, unset)]),
      ...values.map((item) => element("option", { value: item, selected: item === value }, item)),
    )
    select.onchange = () => change((select.value || undefined) as T | undefined)
    return row(legend, select)
  }
  const scale: HTMLInputElement = element("input", {
    type: "range",
    min: String(MIN_SCALE),
    max: String(MAX_SCALE),
    step: "0.05",
    value: String(settings.scale),
    className: "flex-1 min-w-0 accent-accent",
  })
  scale.onchange = () => save({ ...settings, scale: Number(scale.value) })
  const groups = groupTabs(tabs, { hidden: [], order: settings.order })
  const names = groups.flatMap((entry) => entry.tabs.map((tab) => tab.name))
  const move = (name: string, by: number) => {
    const next = [...names]
    const index = next.indexOf(name)
    next.splice(index, 1)
    next.splice(index + by, 0, name)
    save({ ...settings, order: next })
  }
  const arrow = (tab: PanelTab, by: number, disabled: boolean) =>
    element(
      "button",
      {
        type: "button",
        disabled,
        ariaLabel: `Move ${tab.title} ${by < 0 ? "up" : "down"}`,
        className: UI.iconButton,
        onclick: () => move(tab.name, by),
      },
      by < 0 ? "↑" : "↓",
    )
  const tabRows = groups.flatMap(({ group, tabs: grouped }) => [
    element(
      "div",
      { className: UI.groupHead },
      element("span", { className: "font-medium text-fg-2" }, group),
      element("span", { className: "text-fg-4" }, String(grouped.length)),
    ),
    ...grouped.map((tab, index) => {
      const shown: HTMLInputElement = element("input", {
        type: "checkbox",
        checked: !settings.hidden.includes(tab.name),
        className: "flex-none m-0 accent-accent",
      })
      shown.onchange = () =>
        save({
          ...settings,
          hidden: shown.checked ? settings.hidden.filter((name) => name !== tab.name) : [...settings.hidden, tab.name],
        })
      return element(
        "div",
        { className: "flex items-center gap-3 h-8 mx-1.5 px-2.5 rounded-md hover:bg-hover" },
        shown,
        element("span", { className: "flex-1 min-w-0 truncate font-medium text-sm text-fg" }, tab.title),
        element("span", { className: "flex-none w-28 truncate text-xs text-fg-3" }, tab.module),
        arrow(tab, -1, index === 0),
        arrow(tab, 1, index === grouped.length - 1),
      )
    }),
  ])
  const top = header(SETTINGS_ICON, "Panel settings")
  content.replaceChildren(
    top.node,
    element(
      "div",
      { className: "flex-1 min-h-0 flex overflow-auto" },
      element(
        "fieldset",
        { className: "w-96 flex-none flex flex-col gap-4 m-0 px-5 py-4 border-0 border-r border-line" },
        element("legend", { className: "sr-only" }, "Appearance"),
        element(
          "div",
          { className: "flex flex-col gap-1" },
          element("span", { className: UI.label, ariaHidden: "true" }, "Appearance"),
          row(
            "Position",
            element(
              "button",
              {
                type: "button",
                className: UI.button,
                onclick: () => save((({ panel: _panel, pill: _pill, ...rest }) => rest)(settings)),
              },
              "Reset position",
            ),
          ),
          choice("Theme", THEMES, settings.theme, (theme) => save({ ...settings, theme: theme ?? "system" })),
          row("Scale", scale),
          choice(
            "Toolbar placement",
            PLACEMENTS,
            settings.placement,
            (placement) =>
              save(placement ? { ...settings, placement } : (({ placement: _, ...rest }) => rest)(settings)),
            `config (${config.placement})`,
          ),
        ),
        element(
          "p",
          { className: "m-0 text-xs leading-normal text-fg-3" },
          "These settings live in this browser only, under ",
          element("code", { className: "font-mono" }, 'localStorage["hamur:devtools"]'),
          ".",
        ),
      ),
      element(
        "fieldset",
        { className: "flex-1 min-w-0 m-0 p-0 pt-0.5 pb-1.5 border-0" },
        element("legend", { className: "sr-only" }, "Tabs"),
        ...(tabRows.length ? tabRows : [element("p", { className: UI.notice }, "No devtools tabs are registered.")]),
      ),
    ),
  )
}

const shortcut = config.shortcut === false ? undefined : parseShortcut(config.shortcut)
if (shortcut && framed) {
  window.addEventListener(
    "keydown",
    (event) => {
      if (!matchesShortcut(event, shortcut) || isTyping(event)) return
      event.preventDefault()
      ;(window.parent as unknown as Record<string, { toolbar?: { close(): void } } | undefined>)[
        DEVTOOLS_HOOK
      ]?.toolbar?.close()
    },
    true,
  )
}

settingsButton.onclick = () => (location.hash = "#/settings")
const windowButton = document.querySelector<HTMLButtonElement>("[data-window]")
if (windowButton) {
  windowButton.hidden = !framed
  windowButton.onclick = () => {
    const url = `${config.baseURL}_hamur/devtools/${current() ? `#/${current()}` : ""}`
    if (window.open(url, OWN_WINDOW, "popup,width=1100,height=760")) toolbarOf()?.close()
  }
}

const DRAG_IGNORED = "button, a, input, select, textarea"
document.addEventListener("pointerdown", (down) => {
  const control = toolbarOf()
  const target = down.target as Element
  const handle = target.closest<HTMLElement>("[data-drag]")
  if (!control || !handle || down.button !== 0 || target.closest(DRAG_IGNORED)) return
  handle.setPointerCapture(down.pointerId)
  const start = control.rect()
  let moved = false
  const inPage = (event: PointerEvent) => {
    const frame = control.rect()
    return { x: event.clientX + frame.x, y: event.clientY + frame.y }
  }
  const origin = { x: down.clientX + start.x, y: down.clientY + start.y }
  const to = (event: PointerEvent) => {
    const at = inPage(event)
    return { ...start, x: start.x + at.x - origin.x, y: start.y + at.y - origin.y }
  }
  const move = (event: PointerEvent) => {
    moved = true
    control.place(to(event), false)
  }
  const up = (event: PointerEvent) => {
    handle.removeEventListener("pointermove", move)
    handle.removeEventListener("pointerup", up)
    if (moved) control.place(to(event), true)
  }
  handle.addEventListener("pointermove", move)
  handle.addEventListener("pointerup", up)
})
document.addEventListener("dblclick", (event) => {
  const target = event.target as Element
  if (target.closest("[data-drag]") && !target.closest(DRAG_IGNORED)) toolbarOf()?.dock()
})

window.addEventListener("hashchange", () => {
  if (framed && readView().open) {
    const tab = current()
    writeView(tab === undefined ? { open: true } : { open: true, tab })
  }
  render()
})
window.addEventListener("storage", () => {
  settings = readSettings()
  applySettings()
  render()
})

applySettings()
;(own ? connectBridge().then((page) => void (bridged = page)) : Promise.resolve())
  .then(() => fetch(`${config.baseURL}_hamur/devtools/api/tabs`))
  .then((response) => response.json() as Promise<{ tabs: PanelTab[] }>)
  .then((answer) => {
    tabs = answer.tabs
    render()
  })
  .catch((error: unknown) =>
    content.replaceChildren(
      failure(`Could not read the devtools tabs: ${error instanceof Error ? error.message : String(error)}`),
    ),
  )
onDevtoolsEvent("devtools:reload", () => location.reload())
