import type { CursorPage } from "hamur/server"
import type { Room } from "../src/server/form-room.ts"
import { segment } from "./api.ts"
import type { DashboardContext } from "./dashboard.ts"
import { button, el } from "./dom.ts"

/** What visitors sent: each has a status. */
interface Received {
  id: string
  at: string
  status: string
}

export interface ReceivedOptions<T extends Received, R> {
  ctx: DashboardContext
  title: string
  /** The path of the list in the API; each item is below it. */
  path: string
  noun: "message" | "comment"
  /** Where they are, in the question before all are deleted. */
  place: string
  statuses: ReadonlyArray<readonly [status: T["status"], label: string]>
  /** The status the list opens with; every one without it. */
  first?: T["status"]
  /** The filters beside that of the status, each by its key in the query; `of` is the filter in the question before all are deleted. */
  filters?: ReadonlyArray<{ key: string; input: HTMLInputElement; of(value: string): string }>
  /** What is shown below the time and the status. */
  show(item: T): HTMLElement
  /** How full it is: the text, whether to warn, and what is held with `by` more of a status, where no answer says it. */
  room: { text(room: R): string; warns(room: R): boolean; count(room: R, status: string, by: 1 | -1): R }
}

export const isFilling = ({ count, max }: Room): boolean => count * 100 >= max * 80

/** `rooms` with their names as one line, and what happens once one is full. */
export function roomLine(
  rooms: ReadonlyArray<readonly [name: string, room: Room]>,
  noun: string,
  makes = { full: "delete some", nearly: `delete ${noun}s you do not need, such as every one marked as spam` },
): string {
  const texts = rooms.map(
    ([name, { count, max }]) => `${name}${count.toLocaleString("en")} of ${max.toLocaleString("en")} ${noun}s`,
  )
  const warning = rooms.some(([, { count, max }]) => count >= max)
    ? `Full: no new ${noun} is taken until you ${makes.full}.`
    : rooms.some(([, room]) => isFilling(room))
      ? `Nearly full: ${makes.nearly}.`
      : undefined
  return `${texts.join("; ")}.${warning === undefined ? "" : ` ${warning}`}`
}

/** What visitors sent, 50 at a time: mark one, delete one, or delete all of a status. What they wrote is shown as text. */
export function receivedPage<T extends Received, R>({
  ctx,
  title,
  path,
  noun,
  place,
  statuses,
  first,
  filters = [],
  show: contentOf,
  room: rooms,
}: ReceivedOptions<T, R>): { element: HTMLElement; loaded: Promise<void> } {
  const { doc, api, timeZone = "UTC" } = ctx
  const confirm = (question: string) => doc.defaultView!.confirm(question)
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const list = el(doc, "div")
  const room = el(doc, "p", { class: "cms-room" })
  const heading = `${noun[0]!.toUpperCase()}${noun.slice(1)}s`
  const filter = el(doc, "select", { "aria-label": heading }, [
    el(doc, "option", { value: "" }, [`All ${noun}s`]),
    ...statuses.map(([value, label]) => el(doc, "option", { value }, [label])),
  ]) as HTMLSelectElement
  filter.value = first ?? ""
  let cursor: string | null = null
  let reads = 0
  let isReading = false
  const more = button(doc, "Load more", () => void load(cursor))
  more.element.hidden = true

  const show = (item: T): HTMLElement => {
    const { id, at, status } = item
    const time = new Date(at).toLocaleString("en", { dateStyle: "medium", timeStyle: "short", timeZone })
    const mark = el(
      doc,
      "select",
      { "aria-label": `Status of the ${noun} of ${time}` },
      statuses.map(([value, label]) => el(doc, "option", { value }, [label])),
    ) as HTMLSelectElement
    mark.value = status
    let saved: string = status
    mark.addEventListener("change", async () => {
      // Two changes at once could be stored in the other order.
      mark.disabled = true
      const answer = await api.send("PATCH", `${path}/${segment(id)}`, { status: mark.value })
      mark.disabled = false
      notice.textContent = answer.ok ? "Saved" : answer.message
      if (!answer.ok) {
        mark.value = saved
        return
      }
      if (held !== undefined) showRoom(rooms.count(rooms.count(held, saved, -1), mark.value, 1))
      saved = mark.value
      await refresh()
    })
    // A read that still runs, or that replaced this row meanwhile, may hold it as it was.
    const refresh = async () => {
      if (isReading || !list.contains(section)) await load(null)
    }
    const remove = async () => {
      if (!confirm(`Delete the ${noun} of ${time} for good?`)) return
      const answer = await api.send<{ room?: R }>("DELETE", `${path}/${segment(id)}`, {})
      notice.textContent = answer.ok ? "Deleted" : answer.message
      if (!answer.ok) return
      const refreshed = refresh()
      section.remove()
      const now = answer.data.room ?? (held === undefined ? undefined : rooms.count(held, saved, -1))
      if (now !== undefined) showRoom(now)
      await refreshed
    }
    const section = el(doc, "section", { class: "cms-group", [`data-${noun}`]: id }, [
      el(doc, "div", { class: "cms-actions" }, [
        el(doc, "time", { datetime: at }, [time]),
        mark,
        button(doc, "Delete", () => void remove(), { "aria-label": `Delete the ${noun} of ${time}` }).element,
      ]),
      contentOf(item),
    ])
    return section
  }

  let held: R | undefined
  const showRoom = (now: R) => {
    held = now
    room.textContent = rooms.text(now)
    if (rooms.warns(now)) room.setAttribute("role", "alert")
    else room.removeAttribute("role")
  }

  const chosen = () =>
    filters.map(({ key, input, of }) => ({ key, value: input.value.trim(), of })).filter(({ value }) => value !== "")
  const named = (): Record<string, string> => Object.fromEntries(chosen().map(({ key, value }) => [key, value]))

  async function load(after: string | null): Promise<void> {
    const own = ++reads
    isReading = true
    if (after === null) {
      cursor = null
      more.element.hidden = true
    }
    const query = new URLSearchParams({
      ...(filter.value === "" ? {} : { status: filter.value }),
      ...named(),
      ...(after === null ? {} : { cursor: after }),
    })
    const answer = await api.get<CursorPage<T> & { room: R }>(path, query)
    if (own !== reads) return
    isReading = false
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    showRoom(answer.data.room)
    const shown = answer.data.items.map(show)
    if (after === null) list.replaceChildren(...(shown.length ? shown : [el(doc, "p", {}, [`No ${noun}s`])]))
    else list.append(...shown)
    cursor = answer.data.nextCursor
    more.element.hidden = cursor === null
  }

  filter.addEventListener("change", () => void load(null))
  for (const { input } of filters) input.addEventListener("change", () => void load(null))
  const clear = async () => {
    const status = filter.value || "all"
    const which = statuses.find(([value]) => value === status)?.[1].toLowerCase()
    const also = chosen().map(({ value, of }) => ` ${of(value)}`)
    if (!confirm(`Delete every ${which === undefined ? "" : `${which} `}${noun}${also.join("")} of ${place} for good?`))
      return
    const answer = await api.send<{ deleted: number; left?: true }>("DELETE", path, { status, ...named() })
    notice.textContent = answer.ok
      ? `${answer.data.deleted} deleted${answer.data.left ? "; there are more, so delete again" : ""}`
      : answer.message
    if (answer.ok) await load(null)
  }
  const element = el(doc, "section", { class: "cms-page" }, [
    el(doc, "h1", {}, [title]),
    el(doc, "div", { class: "cms-filters" }, [
      filter,
      ...filters.map(({ input }) => el(doc, "hamur-input", {}, [input])),
      button(doc, "Delete all shown", () => void clear()).element,
    ]),
    room,
    notice,
    list,
    more.element,
  ])
  return { element, loaded: load(null) }
}
