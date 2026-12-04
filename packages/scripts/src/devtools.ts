import { defineDevtoolsApp } from "hamur/app"
import {
  axisSeconds,
  consentChips,
  SCRIPTS_HOOK,
  segments,
  shortSrc,
  shownStatus,
  STATUS_LOOK,
  type ShownStatus,
} from "./devtools-model.ts"
import type { ScriptRecord, ScriptsHook } from "./runtime/devtools.ts"

const POLL_MS = 500

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

const CHIP = "inline-flex items-center h-4 px-1.5 rounded bg-active font-medium text-2xs whitespace-nowrap"
const NOTICE = "m-0 p-4 text-sm text-fg-3"

function rowElement(record: ScriptRecord, now: number, seconds: number): HTMLElement {
  const status = shownStatus(record)
  const look = STATUS_LOOK[status]
  const bar = element("span", { className: "relative block h-1.5 rounded-full overflow-hidden bg-field" })
  for (const segment of segments(record, now, seconds)) {
    const piece = element("span", { className: `absolute top-0 h-1.5 ${STATUS_LOOK[segment.status].bar}` })
    piece.style.left = `${segment.left}%`
    piece.style.width = `${segment.width}%`
    piece.dataset.status = segment.status
    bar.append(piece)
  }
  const name = element(
    "span",
    { className: "flex flex-col min-w-0" },
    element("span", { className: "font-medium text-sm text-fg truncate" }, record.key),
    element("span", { className: "font-mono text-xs text-fg-3 truncate" }, shortSrc(record.src)),
  )
  const state = element(
    "span",
    { className: `inline-flex items-center gap-1.5 text-xs ${look.text}` },
    element("span", { className: `flex-none size-2 rounded-full ${look.dot}` }),
    status,
  )
  const row = element(
    "div",
    { className: "flex items-center gap-3 h-12 mx-1.5 px-2.5 rounded-md hover:bg-hover" },
    element("span", { className: "flex-none w-48 flex items-center min-w-0" }, name),
    element("span", { className: "flex-none w-28 truncate text-xs text-fg-2" }, record.trigger),
    element("span", { className: "flex-none w-20 flex items-center" }, state),
    element("span", { className: "flex-1 min-w-0" }, bar),
  )
  row.dataset.script = record.key
  row.dataset.status = status
  row.dataset.trigger = record.trigger
  row.dataset.src = record.src
  if (record.error) row.title = record.error
  return row
}

export default defineDevtoolsApp({
  init(canvas, ctx) {
    if (!ctx.page) {
      const config = JSON.parse(document.getElementById("hamur-devtools-config")!.textContent!) as {
        shortcut: string | false
      }
      canvas.append(
        element(
          "p",
          { className: NOTICE },
          `Open this tab from the app page${config.shortcut === false ? "" : ` (${config.shortcut})`}`,
        ),
      )
      return
    }
    canvas.className = "flex flex-col flex-1 min-h-0"
    const strip = element("div", { className: "flex-none flex items-center gap-2 h-9 px-3 border-b border-line" })
    const body = element("div", { className: "flex-1 min-h-0 overflow-auto pt-1.5 pb-2" })
    canvas.append(strip, body)
    let last = ""

    const paint = () => {
      const hook = (window.parent as unknown as Record<string, ScriptsHook | undefined>)[SCRIPTS_HOOK]
      if (!hook) {
        const text = "This page has no scripts registry; @hamur/scripts is in modules, but the page has not loaded it"
        if (last === text) return
        last = text
        ctx.setBadge(undefined)
        strip.replaceChildren()
        return void body.replaceChildren(element("p", { className: NOTICE }, text))
      }
      const records = hook.list()
      const now = hook.now()
      const seconds = axisSeconds(now)
      const consent = hook.consent()
      const snapshot = JSON.stringify({
        records,
        consent,
        seconds,
        now: records.some(({ status }) => status === "loading" || status === "awaitingLoad") ? now : 0,
      })
      if (snapshot === last) return
      last = snapshot
      ctx.setBadge(records.length ? String(records.length) : undefined)
      const chips = consentChips(consent)
      strip.replaceChildren(
        element("span", { className: "text-xs text-fg-3" }, "Consent"),
        ...(chips.length
          ? chips.map((chip) =>
              element("span", { className: `${CHIP} ${chip.granted ? "text-green" : "text-red"}` }, chip.text),
            )
          : [
              element(
                "span",
                { className: "text-xs text-fg-4" },
                consent ? "nothing granted yet" : "not used on this page",
              ),
            ]),
        element("span", { className: "flex-1" }),
        ...(Object.keys(STATUS_LOOK) as ShownStatus[]).map((name) =>
          element(
            "span",
            { className: "inline-flex items-center gap-1.5 ml-2 text-xs text-fg-3" },
            element("span", { className: `rounded-sm size-2 ${STATUS_LOOK[name].dot}` }),
            name,
          ),
        ),
      )
      if (!records.length)
        return void body.replaceChildren(element("p", { className: NOTICE }, "No scripts on this page"))
      body.replaceChildren(
        element(
          "div",
          { className: "flex items-center gap-3 h-7 mx-1.5 px-2.5 text-xs text-fg-3" },
          element("span", { className: "flex-none w-48" }, "Script"),
          element("span", { className: "flex-none w-28" }, "Trigger"),
          element("span", { className: "flex-none w-20" }, "Status"),
          element("span", { className: "flex-1" }, `0 – ${seconds} s`),
        ),
        ...records.map((record) => rowElement(record, now, seconds)),
      )
    }

    paint()
    const timer = setInterval(paint, POLL_MS)
    return () => clearInterval(timer)
  },
})
