import type { CursorPage } from "hamur/server"
import { formFields } from "../src/form.ts"
import { collectionLabel } from "../src/label.ts"
import type { AdminCollection } from "../src/server/admin/types.ts"
import type { FormRoom, Room } from "../src/server/form-room.ts"
import type { Submission, SubmissionStatus } from "../src/server/submissions.ts"
import { segment } from "./api.ts"
import type { DashboardContext } from "./dashboard.ts"
import { button, el } from "./dom.ts"

const STATUSES: ReadonlyArray<[status: SubmissionStatus, label: string]> = [
  ["new", "New"],
  ["done", "Done"],
  ["spam", "Spam"],
]

const textOf = (value: unknown): string => {
  if (typeof value === "string") return value
  if (typeof value === "boolean") return value ? "Yes" : "No"
  return Array.isArray(value) ? value.map(textOf).join(", ") : JSON.stringify(value)
}

const isFilling = ({ count, max }: Room) => count * 100 >= max * 80

/** How full the form is, and the site once its forms together are 80 % full, with what happens then. */
function roomText({ form, site }: FormRoom): string {
  const of = ({ count, max }: Room) => `${count.toLocaleString("en")} of ${max.toLocaleString("en")} messages`
  const texts = [of(form), ...(isFilling(site) ? [`all forms of the site: ${of(site)}`] : [])]
  const isFull = [form, site].some(({ count, max }) => count >= max)
  const warning = isFull
    ? "Full: no new message is taken until you delete some."
    : isFilling(form) || isFilling(site)
      ? "Nearly full: delete messages you do not need, such as every one marked as spam."
      : undefined
  return `${texts.join("; ")}.${warning === undefined ? "" : ` ${warning}`}`
}

/** The messages visitors sent with a form, 50 at a time: mark one, delete one, or delete all of a status. What a visitor wrote is shown as text. */
export function submissionsPage({
  doc,
  api,
  timeZone = "UTC",
  collection,
}: DashboardContext & { collection: AdminCollection }): { element: HTMLElement; loaded: Promise<void> } {
  const path = `forms/${segment(collection.name)}`
  const labels = new Map(formFields(collection.schema).map(({ name, label }) => [name, label]))
  const confirm = (question: string) => doc.defaultView!.confirm(question)
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const list = el(doc, "div")
  const room = el(doc, "p", { class: "cms-room" })
  const filter = el(doc, "select", { "aria-label": "Messages" }, [
    el(doc, "option", { value: "" }, ["All messages"]),
    ...STATUSES.map(([value, label]) => el(doc, "option", { value }, [label])),
  ]) as HTMLSelectElement
  let cursor: string | null = null
  let reads = 0
  let isReading = false
  const more = button(doc, "Load more", () => void load(cursor))
  more.element.hidden = true

  const show = ({ id, at, data, status }: Submission): HTMLElement => {
    const time = new Date(at).toLocaleString("en", { dateStyle: "medium", timeStyle: "short", timeZone })
    const mark = el(
      doc,
      "select",
      { "aria-label": `Status of the message of ${time}` },
      STATUSES.map(([value, label]) => el(doc, "option", { value }, [label])),
    ) as HTMLSelectElement
    mark.value = status
    let saved = status
    mark.addEventListener("change", async () => {
      // Two changes at once could be stored in the other order.
      mark.disabled = true
      const answer = await api.send("PATCH", `${path}/${segment(id)}`, { status: mark.value })
      mark.disabled = false
      notice.textContent = answer.ok ? "Saved" : answer.message
      if (answer.ok) saved = mark.value as SubmissionStatus
      else mark.value = saved
    })
    const remove = async () => {
      if (!confirm(`Delete the message of ${time} for good?`)) return
      const answer = await api.send("DELETE", `${path}/${segment(id)}`, {})
      notice.textContent = answer.ok ? "Deleted" : answer.message
      if (!answer.ok) return
      section.remove()
      if (held)
        showRoom({
          form: { ...held.form, count: held.form.count - 1 },
          site: { ...held.site, count: held.site.count - 1 },
        })
      // The read that still runs may hold the message.
      if (isReading) await load(null)
    }
    const section = el(doc, "section", { class: "cms-group", "data-message": id }, [
      el(doc, "div", { class: "cms-actions" }, [
        el(doc, "time", { datetime: at }, [time]),
        mark,
        button(doc, "Delete", () => void remove(), { "aria-label": `Delete the message of ${time}` }).element,
      ]),
      el(
        doc,
        "dl",
        {},
        Object.entries(data).flatMap(([name, value]) => [
          el(doc, "dt", {}, [labels.get(name) ?? name]),
          el(doc, "dd", { class: "cms-message" }, [textOf(value)]),
        ]),
      ),
    ])
    return section
  }

  let held: FormRoom | undefined
  const showRoom = (now: FormRoom) => {
    held = now
    room.textContent = roomText(now)
    if (isFilling(now.form) || isFilling(now.site)) room.setAttribute("role", "alert")
    else room.removeAttribute("role")
  }

  async function load(after: string | null): Promise<void> {
    const own = ++reads
    isReading = true
    if (after === null) {
      cursor = null
      more.element.hidden = true
    }
    const query = new URLSearchParams({
      ...(filter.value === "" ? {} : { status: filter.value }),
      ...(after === null ? {} : { cursor: after }),
    })
    const answer = await api.get<CursorPage<Submission> & { room: FormRoom }>(path, query)
    if (own !== reads) return
    isReading = false
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    showRoom(answer.data.room)
    const shown = answer.data.items.map(show)
    if (after === null) list.replaceChildren(...(shown.length ? shown : [el(doc, "p", {}, ["No messages"])]))
    else list.append(...shown)
    cursor = answer.data.nextCursor
    more.element.hidden = cursor === null
  }

  filter.addEventListener("change", () => void load(null))
  const clear = async () => {
    const status = filter.value || "all"
    const which = STATUSES.find(([value]) => value === status)?.[1].toLowerCase()
    if (!confirm(`Delete every ${which === undefined ? "" : `${which} `}message of this form for good?`)) return
    const answer = await api.send<{ deleted: number }>("DELETE", path, { status })
    notice.textContent = answer.ok ? `${answer.data.deleted} deleted` : answer.message
    if (answer.ok) await load(null)
  }
  const element = el(doc, "section", { class: "cms-page" }, [
    el(doc, "h1", {}, [collectionLabel(collection)]),
    el(doc, "div", { class: "cms-filters" }, [filter, button(doc, "Delete all shown", () => void clear()).element]),
    room,
    notice,
    list,
    more.element,
  ])
  return { element, loaded: load(null) }
}
