import { defineIsland } from "@hamur/adapter-html"
import { escapeHtml } from "../../lib/html.ts"
import type { Row } from "../../lib/search-source.ts"

const GAP = 8
const EDGE = 16

const source = () => import("../../lib/search-source.ts")

export default defineIsland({
  render: () => "",
  hydrate() {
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
      const found = await (await source()).find(query)
      if ((input()?.value ?? "") !== query) return
      rows = found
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
      void source()
        .then(({ warm }) => warm())
        .catch(() => {})
      void search("")
    }

    const onKeydown = (event: KeyboardEvent) => {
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
    }

    const onInput = (event: Event) => {
      if (event.target instanceof HTMLInputElement && event.target.hasAttribute("data-search-input"))
        void search(event.target.value)
    }

    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return
      if (event.target.closest("[data-search-open]")) return open()
      const popup = dialog()
      if (!popup?.open) return
      if (event.target === popup || event.target.closest(".ds-pick-item")) popup.close()
    }

    document.addEventListener("keydown", onKeydown)
    document.addEventListener("input", onInput)
    document.addEventListener("click", onClick)
    return () => {
      document.removeEventListener("keydown", onKeydown)
      document.removeEventListener("input", onInput)
      document.removeEventListener("click", onClick)
    }
  },
})
