import type { AdminCollection } from "../src/server/admin/types.ts"
import type { AdminComment, CommentsRoom } from "../src/server/comments.ts"
import { segment } from "./api.ts"
import type { DashboardContext } from "./dashboard.ts"
import { button, el } from "./dom.ts"
import { isFilling, receivedPage, roomLine } from "./received.ts"

/** The comments of the site, those that wait first; by the name they show or by account, as for someone who asks for their own to be deleted. */
export function commentsPage(ctx: DashboardContext & { collections: readonly AdminCollection[] }): {
  element: HTMLElement
  loaded: Promise<void>
} {
  const { doc, base, open } = ctx
  const name = el(doc, "input", { type: "text", "aria-label": "Name", placeholder: "Name" }) as HTMLInputElement
  const account = el(doc, "input", {
    type: "text",
    "aria-label": "Account",
    placeholder: "Account id",
  }) as HTMLInputElement
  const showAll = (user: string) => {
    name.value = ""
    account.value = user
    account.dispatchEvent(new doc.defaultView!.Event("change"))
  }
  const entryLink = ({ collection, entry }: AdminComment) => {
    // An entry that is a file alone has no page in the admin.
    if (!ctx.collections.some(({ name }) => name === collection)) return `${collection}/${entry}`
    const path = `/c/${segment(collection)}/${segment(entry)}`
    const link = el(doc, "a", { href: `${base}${path}` }, [`${collection}/${entry}`])
    link.addEventListener("click", (event) => {
      event.preventDefault()
      open(path)
    })
    return link
  }
  return receivedPage<AdminComment, CommentsRoom>({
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
    filters: [
      { key: "name", input: name, of: (value) => `by ${JSON.stringify(value)}` },
      { key: "user", input: account, of: (value) => `of the account ${JSON.stringify(value)}` },
    ],
    show: (comment) =>
      el(doc, "div", {}, [
        el(doc, "p", {}, [
          el(doc, "strong", {}, [comment.name]),
          ` (${comment.typed ? `name typed by ${comment.user === undefined ? "a guest" : "an account"}` : "name of the account"}), ${comment.reply ? "a reply on" : "on"} `,
          entryLink(comment),
        ]),
        el(doc, "p", { class: "cms-message" }, [comment.text]),
        ...(comment.user === undefined
          ? []
          : [button(doc, "Show all of this account", () => showAll(comment.user!)).element]),
      ]),
    room: {
      text: ({ approved, pending }) =>
        roomLine(
          [
            ["Shown: ", approved],
            ["waiting: ", pending],
          ],
          "comment",
          { full: "approve or delete some", nearly: "approve or delete some" },
        ),
      warns: ({ approved, pending }) => isFilling(approved) || isFilling(pending),
      count: (room, status, by) =>
        status === "approved" || status === "pending"
          ? { ...room, [status]: { ...room[status], count: room[status].count + by } }
          : room,
    },
  })
}
