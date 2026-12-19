import type { SignupState } from "../src/server/admin/shell.ts"
import { createApi, type Fetcher } from "./api.ts"
import { el } from "./dom.ts"
import { allSitesLink } from "./sites.ts"

/** The signup page of the base host: the new site's name and address, then `go` opens the link that signs its owner in there; without one the page says so and stays. It links the sites the user has. */
export function mountSignup(
  doc: Document,
  { base, signup }: SignupState,
  fetcher: Fetcher,
  go: (url: string) => void = (url) => doc.defaultView!.location.assign(url),
): void {
  const api = createApi(base, fetcher)
  const input = (name: string, label: string, more: Record<string, string>) =>
    el(doc, "input", { name, "aria-label": label, placeholder: label, required: "", ...more }) as HTMLInputElement
  const name = input("name", "Site name", { maxlength: "100" })
  const slug = input("slug", "Address", { maxlength: "63", autocapitalize: "none", spellcheck: "false" })
  const submit = el(doc, "button", { type: "submit" }, ["Create site"]) as HTMLButtonElement
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const form = el(doc, "form", {}, [
    el(doc, "hamur-input", {}, [name]),
    el(doc, "hamur-input", {}, [slug]),
    el(doc, "span", {}, [`.${signup.baseDomain}`]),
    submit,
  ])
  form.addEventListener("submit", async (event) => {
    event.preventDefault()
    submit.disabled = true
    const answer = await api.send<{ url: string; notice?: string }>("POST", "signup", {
      name: name.value,
      slug: slug.value.trim().toLowerCase(),
    })
    if (answer.ok && answer.data.notice === undefined) return go(answer.data.url)
    notice.textContent = answer.ok ? answer.data.notice! : answer.message
    submit.disabled = false
  })
  doc
    .getElementById("admin")!
    .replaceChildren(
      el(doc, "main", {}, [
        el(doc, "section", { class: "cms-page" }, [el(doc, "h1", {}, ["Create a site"]), form, notice]),
        allSitesLink(doc, `${base}/sites`),
      ]),
    )
}
