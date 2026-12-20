import type { AdminComment } from "../src/server/comments.ts"
import type { Room } from "../src/server/form-room.ts"
import { segment } from "./api.ts"
import type { DashboardContext } from "./dashboard.ts"
import { el } from "./dom.ts"
import { isFilling, receivedPage, roomLine } from "./received.ts"

/** The comments of the site, those that wait first; by the exact name they show, as for someone who asks for their own to be deleted. */
export function commentsPage(ctx: DashboardContext): { element: HTMLElement; loaded: Promise<void> } {
  const { doc, base, open } = ctx
  const name = el(doc, "input", { type: "text", "aria-label": "Name", placeholder: "Name" }) as HTMLInputElement
  const entryLink = ({ collection, entry }: AdminComment) => {
    const path = `/c/${segment(collection)}/${segment(entry)}`
    const link = el(doc, "a", { href: `${base}${path}` }, [`${collection}/${entry}`])
    link.addEventListener("click", (event) => {
      event.preventDefault()
      open(path)
    })
    return link
  }
  return receivedPage<AdminComment, Room>({
    ctx,
    title: "Comments",
    path: "comments",
    noun: "comment",
    place: "this site",
    statuses: [
      ["pending", "Waiting"],
      ["approved", "Approved"],
      ["spam", "Spam"],
    ],
    first: "pending",
    filter: { key: "name", input: name },
    show: (comment) =>
      el(doc, "div", {}, [
        el(doc, "p", {}, [
          el(doc, "strong", {}, [comment.name]),
          ` ${comment.account ? "with an account" : "guest"}, ${comment.reply ? "a reply on" : "on"} `,
          entryLink(comment),
        ]),
        el(doc, "p", { class: "cms-message" }, [comment.text]),
      ]),
    room: {
      text: (room) => roomLine([["", room]], "comment"),
      warns: isFilling,
      less: (room) => ({ ...room, count: room.count - 1 }),
    },
  })
}
