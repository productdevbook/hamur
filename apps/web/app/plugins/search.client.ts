import { useSearchCollection } from "@hamur/content/html"
import { queryCollection, queryCollectionSearchSections } from "@hamur/content/query"
import { definePlugin } from "hamur/app"
import { publishedId } from "../../lib/heading-id.ts"
import { escapeHtml } from "../../lib/html.ts"

interface Row {
  href: string
  title: string
  excerpt?: string
  group: string
}

const LIMIT = 8
const EXCERPT = 90
const GAP = 8
const EDGE = 16

const groupOf = (path: string): string => {
  const segments = path.split("/").filter(Boolean)
  return segments.length > 1 ? segments[0]!.replace(/-/g, " ").replace(/^./, (char) => char.toUpperCase()) : "Guide"
}

function excerptOf(text: string, term: string): string {
  const at = text.toLowerCase().indexOf(term)
  if (at < 0) return text.slice(0, EXCERPT)
  const start = Math.max(0, at - 30)
  return `${start ? "…" : ""}${text.slice(start, start + EXCERPT)}`
}

const hrefOf = (id: string): string => {
  const [path, fragment] = id.split("#")
  return fragment === undefined ? path! : `${path}#${publishedId(fragment)}`
}

export default definePlugin(() => {
  const docs = () => useSearchCollection("docs")
  let texts: Promise<Map<string, string>> | undefined
  const textOf = () =>
    (texts ??= queryCollectionSearchSections("docs", { ignoredTags: ["pre"] }).then(
      (sections) => new Map(sections.map((section) => [section.id, section.content])),
    ))
  let rows: Row[] = []
  let highlighted = 0

  const dialog = () => document.querySelector<HTMLDialogElement>("dialog[data-search]")
  const input = () => document.querySelector<HTMLInputElement>("[data-search-input]")

  const paintHighlight = () => {
    const list = document.querySelector("[data-search-list]")
    if (!list) return
    list.querySelectorAll<HTMLElement>(".ds-pick-item").forEach((item, at) => {
      if (at === highlighted) {
        item.setAttribute("data-highlighted", "")
        item.setAttribute("aria-selected", "true")
        item.scrollIntoView({ block: "nearest" })
        input()?.setAttribute("aria-activedescendant", item.id)
      } else {
        item.removeAttribute("data-highlighted")
        item.setAttribute("aria-selected", "false")
      }
    })
  }

  const paint = (query: string) => {
    const list = document.querySelector("[data-search-list]")
    const count = document.querySelector("[data-search-count]")
    if (!list) return
    highlighted = 0
    input()?.removeAttribute("aria-activedescendant")
    if (!rows.length) {
      list.innerHTML = `<p class="ds-pick-empty">No page matches “${escapeHtml(query.trim())}”.</p>`
      if (count) count.textContent = "0 pages"
      return
    }
    const groups = new Map<string, Row[]>()
    for (const row of rows) groups.set(row.group, [...(groups.get(row.group) ?? []), row])
    let at = 0
    list.innerHTML = [...groups]
      .map(([name, members]) => {
        const items = members
          .map((row) => {
            const excerpt = row.excerpt ? `<small>${escapeHtml(row.excerpt)}</small>` : ""
            return `<a class="ds-pick-item" id="ds-search-${at++}" role="option" href="${escapeHtml(row.href)}"${excerpt ? " data-two" : ""}><span>${escapeHtml(row.title)}</span>${excerpt}</a>`
          })
          .join("")
        return `<div class="ds-pick-group" role="group" aria-label="${escapeHtml(name)}"><div class="ds-pick-glabel" aria-hidden="true"><span>${escapeHtml(name)}</span><span>${members.length}</span></div>${items}</div>`
      })
      .join("")
    if (count) count.textContent = `${rows.length} ${rows.length === 1 ? "page" : "pages"}`
    paintHighlight()
  }

  const search = async (query: string) => {
    const term = query.toLowerCase().split(/\s+/).filter(Boolean)[0]
    if (term === undefined) {
      const pages = await queryCollection("docs").select("path", "title").all()
      if ((input()?.value ?? "") !== query) return
      rows = pages.map((page) => ({ href: page.path, title: page.title ?? page.path, group: groupOf(page.path) }))
      return paint(query)
    }
    const [hits, bodies] = await Promise.all([docs().search(query, { limit: LIMIT }), textOf()])
    if ((input()?.value ?? "") !== query) return
    rows = hits.map((hit) => ({
      href: hrefOf(hit.id),
      title: hit.title,
      excerpt: excerptOf(bodies.get(hit.id) ?? hit.titles.join(" › "), term),
      group: groupOf(hit.id.split("#")[0]!),
    }))
    paint(query)
  }

  /** Under the visible trigger, as hamur's popup sits under its button. */
  const place = (popup: HTMLDialogElement) => {
    const trigger = [...document.querySelectorAll<HTMLElement>("[data-search-open]")].find(
      (element) => element.getClientRects().length > 0,
    )
    const rect = trigger?.getBoundingClientRect()
    const width = Math.min(380, window.innerWidth - EDGE * 2)
    const left = rect ? Math.min(Math.max(EDGE, rect.left), window.innerWidth - width - EDGE) : EDGE
    popup.style.top = `${rect ? rect.bottom + GAP : EDGE}px`
    popup.style.left = `${left}px`
  }

  const open = () => {
    const popup = dialog()
    const field = input()
    if (!popup || !field || popup.open) return
    field.value = ""
    place(popup)
    popup.showModal()
    field.focus()
    void docs()
      .init()
      .catch(() => {})
    void search("")
  }

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault()
      const popup = dialog()
      if (popup?.open) popup.close()
      else open()
      return
    }
    if (!(event.target instanceof HTMLInputElement) || !event.target.hasAttribute("data-search-input")) return
    const items = document.querySelectorAll<HTMLAnchorElement>("[data-search-list] .ds-pick-item")
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      if (!items.length) return
      highlighted = (highlighted + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
      paintHighlight()
    } else if (event.key === "Enter") {
      event.preventDefault()
      items[highlighted]?.click()
    }
  })

  document.addEventListener("input", (event) => {
    if (event.target instanceof HTMLInputElement && event.target.hasAttribute("data-search-input"))
      void search(event.target.value)
  })

  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return
    if (event.target.closest("[data-search-open]")) return open()
    const popup = dialog()
    if (!popup?.open) return
    if (event.target === popup || event.target.closest(".ds-pick-item")) popup.close()
  })
})
