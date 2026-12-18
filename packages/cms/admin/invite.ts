import type { InviteState } from "../src/server/admin/shell.ts"
import { createApi, type Fetcher } from "./api.ts"
import { button, el } from "./dom.ts"

/** The page of an invite's link: its one button accepts, then `go` opens the admin. */
export function mountInvite(
  doc: Document,
  { base, invite }: InviteState,
  fetcher: Fetcher,
  go: (url: string) => void = (url) => doc.defaultView!.location.assign(url),
): void {
  const api = createApi(base, fetcher)
  const token = new URLSearchParams(doc.defaultView!.location.search).get("token")
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const accept = async (): Promise<void> => {
    join.native.disabled = true
    const answer = await api.send("POST", "invites/accept", { token })
    if (answer.ok) return go(base)
    notice.textContent = answer.message
    join.native.disabled = false
  }
  const join = button(doc, "Join", () => void accept())
  doc
    .getElementById("admin")!
    .replaceChildren(
      el(doc, "main", {}, [
        el(doc, "section", { class: "cms-page" }, [
          el(doc, "h1", {}, [`Join ${invite.site} as ${invite.role}`]),
          join.element,
          notice,
        ]),
      ]),
    )
}
