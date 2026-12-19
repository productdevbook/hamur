import type { AdminSite } from "../src/server/admin/sites.ts"
import { segment, type AdminApi } from "./api.ts"
import { button, el } from "./dom.ts"

/** Opens a URL in place of the page. */
export type Go = (url: string) => void

/** A button that opens the admin of site `id` on its own host, signed in by a link made at the press, since one works for a minute and once. */
export function openButton(
  doc: Document,
  api: AdminApi,
  { id, name }: { id: string; name: string },
  { go, notice }: { go: Go; notice: HTMLElement },
): HTMLElement {
  const open = async (): Promise<void> => {
    native.disabled = true
    const answer = await api.send<{ url: string }>("POST", `sites/${segment(id)}/handoff`, {})
    if (answer.ok) return go(answer.data.url)
    notice.textContent = answer.message
    native.disabled = false
  }
  const { element, native } = button(doc, "Open this site's admin", () => void open(), {
    "aria-label": `Open the admin of ${name}`,
  })
  return element
}

/** The account menu: the sites the user is a member of, read when it opens, each but this one with its button. */
export function sitesMenu(doc: Document, api: AdminApi, go: Go): HTMLElement {
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const list = el(doc, "ul", { hidden: "" })
  const lineOf = (site: AdminSite) =>
    el(doc, "li", {}, [
      `${site.name} (${site.host}), ${site.role}${site.current ? ", this site" : ""} `,
      ...(site.current ? [] : [openButton(doc, api, site, { go, notice })]),
    ])
  async function toggle(): Promise<void> {
    list.hidden = !list.hidden
    native.setAttribute("aria-expanded", String(!list.hidden))
    notice.textContent = ""
    if (list.hidden) return
    const answer = await api.get<{ items: AdminSite[] }>("sites")
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    list.replaceChildren(...answer.data.items.map(lineOf))
    if (!answer.data.items.length) notice.textContent = "You are a member of no site yet"
  }
  const { element, native } = button(doc, "Your sites", () => void toggle(), { "aria-expanded": "false" })
  return el(doc, "div", { class: "cms-account" }, [element, list, notice])
}
