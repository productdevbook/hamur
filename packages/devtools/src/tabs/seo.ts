import { defineDevtoolsApp } from "hamur/app"
import { element, pill, UI } from "../panel/ui.ts"
import {
  NETWORK_TITLES,
  NETWORKS,
  seoReport,
  type Network,
  type SeoCard,
  type SeoCheck,
  type SeoReport,
} from "./seo-model.ts"

const POLL_MS = 500

function checkRow(check: SeoCheck): HTMLElement {
  const missing = check.required && check.value === undefined
  const dot = element("span", {
    className: `flex-none size-2 rounded-full ${missing ? "bg-amber" : check.value === undefined ? "bg-fg-3" : "bg-green"}`,
  })
  const value = check.value ?? (missing ? "missing" : "not set")
  const row = element(
    "div",
    { className: "flex items-center gap-3 h-8 mx-1.5 px-2.5 rounded-md" },
    dot,
    element("span", { className: "flex-none w-28 truncate font-mono text-sm font-medium text-fg" }, check.name),
    element(
      "span",
      {
        className: `flex-1 min-w-0 truncate font-mono text-xs ${missing ? "text-amber" : check.value === undefined ? "text-fg-4" : "text-fg-2"}`,
      },
      value,
    ),
  )
  row.dataset.check = check.name
  row.dataset.state = missing ? "missing" : check.value === undefined ? "unset" : "ok"
  return row
}

function cardElement(card: SeoCard): HTMLElement {
  const image = element("div", {
    className: `${card.layout === "large" ? "h-32" : "h-20"} flex items-center justify-center bg-field border-b border-line text-xs overflow-hidden`,
  })
  image.dataset.image = card.image ?? ""
  if (card.image) {
    const picture = element("img", { src: card.image, alt: "", className: "w-full max-h-full object-contain" })
    picture.addEventListener("error", () => {
      image.className += " text-amber"
      image.replaceChildren("og:image could not be loaded")
    })
    image.append(picture)
  } else {
    image.className += " text-amber"
    image.append("og:image missing")
  }
  const lines = [
    card.network === "slack"
      ? element("span", { className: "text-xs font-medium text-fg-2" }, card.siteName ?? card.domain)
      : element("span", { className: "text-xs text-fg-3" }, card.domain),
    element("span", { className: "text-sm font-medium" }, card.title ?? "No title"),
  ]
  if (card.description) lines.push(element("span", { className: "text-xs text-fg-3" }, card.description))
  const box = element(
    "div",
    { className: "flex flex-col rounded-lg overflow-hidden ring-1 ring-inset ring-line" },
    image,
    element("div", { className: "flex flex-col gap-0.5 px-3 py-2.5" }, ...lines),
  )
  box.dataset.card = card.network
  return box
}

export default defineDevtoolsApp({
  init(canvas, ctx) {
    const page = ctx.page
    if (!page) {
      const config = JSON.parse(document.getElementById("hamur-devtools-config")!.textContent!) as {
        shortcut: string | false
      }
      canvas.append(
        element(
          "p",
          { className: UI.notice },
          `Open this tab from the app page${config.shortcut === false ? "" : ` (${config.shortcut})`}`,
        ),
      )
      return
    }
    canvas.className = "flex flex-col flex-1 min-h-0"
    const parent = window.parent
    let network: Network = "x"
    let report: SeoReport | undefined
    let last = ""
    const path = element("span", { className: "font-mono text-xs text-fg-3" })
    const checks = element("div", { className: "w-96 flex-none overflow-auto py-1.5" })
    const pills = element("div", { className: "flex items-center gap-0.5" })
    const preview = element("div")
    canvas.append(
      element(
        "div",
        { className: UI.strip },
        path,
        element("span", { className: "flex-1" }),
        element("span", { className: "text-xs text-fg-4" }, "from the current head"),
      ),
      element(
        "div",
        { className: "flex-1 min-h-0 flex" },
        checks,
        element(
          "div",
          { className: "flex-1 min-w-0 flex flex-col gap-2.5 p-4 border-l border-line overflow-auto" },
          pills,
          preview,
        ),
      ),
    )

    const paint = () => {
      if (!report) return
      const missing = report.missing.length
      checks.replaceChildren(
        element(
          "div",
          { className: UI.groupHead },
          element("span", { className: "font-medium text-fg-2" }, "Checks"),
          element(
            "span",
            { className: missing ? "text-amber" : "text-fg-4" },
            missing ? `${missing} missing` : "none missing",
          ),
        ),
        ...report.checks.map(checkRow),
      )
      pills.replaceChildren(
        ...NETWORKS.map((name) => {
          const button = element(
            "button",
            { type: "button", className: pill(name === network), onclick: () => ((network = name), paint()) },
            NETWORK_TITLES[name],
          )
          button.dataset.network = name
          return button
        }),
      )
      preview.replaceChildren(cardElement(report.cards[network]))
    }

    const read = () => {
      const next = seoReport(page.head(), parent.document.documentElement.lang, parent.location.href)
      const snapshot = JSON.stringify(next)
      path.textContent = page.router.current().path
      if (snapshot === last) return
      last = snapshot
      report = next
      ctx.setBadge(next.missing.length ? String(next.missing.length) : undefined)
      paint()
    }
    read()
    const timer = setInterval(read, POLL_MS)
    return () => clearInterval(timer)
  },
})
