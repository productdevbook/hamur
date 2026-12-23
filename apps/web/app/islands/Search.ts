import { defineIsland } from "@hamur/adapter-html"
import { escapeHtml } from "../../lib/html.ts"
import type { Row } from "../utils/search-source.ts"

const source = () => import("../utils/search-source.ts")

export default defineIsland({
  render: () => "",
  hydrate() {
    let rows: Row[] = []
    let chosen = 0

    const dialog = () => document.querySelector<HTMLDialogElement>("dialog[data-search]")!
    const input = () => document.querySelector<HTMLInputElement>("[data-search-input]")!
    const list = () => document.querySelector("[data-search-list]")!

    const mark = () => {
      const items = [...list().children]
      items.forEach((item, at) => item.setAttribute("aria-selected", String(at === chosen)))
      const item = items[chosen]
      item?.scrollIntoView({ block: "nearest" })
      if (item) input().setAttribute("aria-activedescendant", item.id)
      else input().removeAttribute("aria-activedescendant")
    }

    const paint = () => {
      const home = dialog().dataset.home!.replace(/\/$/, "")
      list().innerHTML = rows
        .map(
          (row, at) =>
            `<a id="hit-${at}" role="option" tabindex="-1" href="${escapeHtml(home + row.href)}"><b>${escapeHtml(row.title)}</b><span>${escapeHtml(row.group)}</span></a>`,
        )
        .join("")
      document.querySelector("[data-search-count]")!.textContent = rows.length
        ? `${rows.length} ${rows.length === 1 ? "result" : "results"}. Arrow keys move, Enter opens.`
        : "No page or heading has these words."
      chosen = 0
      mark()
    }

    const search = async (query: string) => {
      const found = await (await source()).find(query, dialog().dataset.missing!.split(" "))
      if (input().value !== query) return
      rows = found
      paint()
    }

    const open = () => {
      if (dialog().open) return
      input().value = ""
      dialog().showModal()
      input().focus()
      void source()
        .then(({ warm }) => warm())
        .catch(() => {})
      void search("")
    }

    const onKeydown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        if (dialog().open) dialog().close()
        else open()
        return
      }
      if (event.target !== input()) return
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
      if (step && rows.length) {
        event.preventDefault()
        chosen = (chosen + step + rows.length) % rows.length
        mark()
      } else if (event.key === "Enter") {
        event.preventDefault()
        ;(list().children[chosen] as HTMLElement | undefined)?.click()
      } else if (event.key === "Escape") {
        // A search field takes the first Escape to empty itself.
        event.preventDefault()
        dialog().close()
      }
    }

    const onInput = (event: Event) => {
      if (event.target === input()) void search(input().value)
    }

    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return
      if (event.target.closest("[data-search-open]")) return open()
      if (
        dialog().open &&
        (event.target === dialog() || event.target.closest("[data-search-close], [data-search-list] a"))
      )
        dialog().close()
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
