import type { AdminMember, ListedMembers } from "../src/server/admin/members.ts"
import { segment, type AdminApi, type Answer } from "./api.ts"
import { button, el } from "./dom.ts"

/**
 * The members of the site, 50 at a time, each with a select of its role and a Remove button where the user may give and take that role.
 * `changed` runs after a write, which can close invites.
 */
export function membersSection({
  doc,
  api,
  notice,
  changed,
}: {
  doc: Document
  api: AdminApi
  notice: HTMLElement
  changed: () => Promise<void>
}): { element: HTMLElement; loaded: Promise<void> } {
  const body = el(doc, "tbody")
  let cursor: string | null = null
  const more = button(doc, "Load more", () => void load(cursor))
  more.element.hidden = true

  let loads = 0
  async function load(after: string | null): Promise<void> {
    const own = ++loads
    more.native.disabled = true
    const answer = await api.get<ListedMembers>(
      "members",
      after === null ? undefined : new URLSearchParams({ cursor: after }),
    )
    if (own !== loads) return
    more.native.disabled = false
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    const { items, roles, nextCursor } = answer.data
    const lines = items.map((member) => lineOf(member, roles))
    if (after === null) body.replaceChildren(...lines)
    else body.append(...lines)
    cursor = nextCursor
    more.element.hidden = cursor === null
  }

  async function run(write: Promise<Answer<unknown>>, done: string): Promise<boolean> {
    const answer = await write
    await Promise.all([load(null), changed()])
    notice.textContent = answer.ok ? done : answer.message
    return answer.ok
  }

  function lineOf(member: AdminMember, roles: readonly string[]): HTMLElement {
    const { id, role } = member
    const name = member.name ?? member.email ?? id
    const path = `members/${segment(id)}`
    const mine = roles.includes(role)
    const select = el(
      doc,
      "select",
      { "aria-label": `Role of ${name}` },
      roles.map((value) => el(doc, "option", { value, ...(value === role ? { selected: "" } : {}) }, [value])),
    ) as HTMLSelectElement
    let saved: string = role
    select.addEventListener("change", async () => {
      const to = select.value
      select.disabled = true
      if (await run(api.send("PATCH", path, { role: to }), `${name} is now ${to}`)) saved = to
      // the line stays when the list could not be read again
      select.value = saved
      select.disabled = false
    })
    const remove = () => {
      if (doc.defaultView!.confirm(`Remove ${name} from this site?`))
        void run(api.send("DELETE", path, {}), `Removed ${name}`)
    }
    return el(doc, "tr", {}, [
      el(doc, "td", {}, [name]),
      el(doc, "td", {}, [member.email ?? ""]),
      el(doc, "td", {}, [mine ? select : role]),
      el(doc, "td", {}, mine ? [button(doc, "Remove", remove, { "aria-label": `Remove ${name}` }).element] : []),
    ])
  }

  const element = el(doc, "section", { class: "cms-members" }, [
    el(doc, "h2", {}, ["Members"]),
    el(doc, "table", { class: "cms-list" }, [
      el(doc, "thead", {}, [
        el(
          doc,
          "tr",
          {},
          ["Name", "Email", "Role", ""].map((name) => el(doc, "th", { scope: "col" }, [name])),
        ),
      ]),
      body,
    ]),
    more.element,
  ])
  return { element, loaded: load(null) }
}
