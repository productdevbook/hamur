import type { SetupState } from "../src/server/admin/shell.ts"
import { createApi, type Fetcher } from "./api.ts"
import { el } from "./dom.ts"

/** The page that sets a new site up: its name, the code the server logged when `setup.code`, and sample content or none; then `go` opens the admin. */
export function mountSetup(
  doc: Document,
  { base, setup }: SetupState,
  fetcher: Fetcher,
  go: (url: string) => void = (url) => doc.defaultView!.location.assign(url),
): void {
  const api = createApi(base, fetcher)
  const input = (name: string, label: string, more: Record<string, string | undefined>) =>
    el(doc, "input", { name, "aria-label": label, placeholder: label, required: "", ...more }) as HTMLInputElement
  const name = input("name", "Site name", { maxlength: "100", value: setup.name })
  const code = input("code", "Setup code", { autocomplete: "off", autocapitalize: "none", spellcheck: "false" })
  const sample = el(doc, "input", { type: "checkbox", name: "sample", checked: "" }) as HTMLInputElement
  const submit = el(doc, "button", { type: "submit" }, ["Set up"]) as HTMLButtonElement
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const form = el(doc, "form", {}, [
    el(doc, "hamur-input", {}, [name]),
    ...(setup.code
      ? [
          el(doc, "hamur-input", {}, [code]),
          el(doc, "p", {}, ["The server wrote the setup code to its log, unless HAMUR_LOG_LEVEL is silent."]),
        ]
      : []),
    ...(setup.sample ? [el(doc, "label", {}, [sample, " Add sample content"])] : []),
    submit,
  ])
  form.addEventListener("submit", async (event) => {
    event.preventDefault()
    submit.disabled = true
    const answer = await api.send<{ url: string }>("POST", "setup", {
      name: name.value,
      ...(setup.code ? { code: code.value.trim() } : {}),
      sample: setup.sample && sample.checked,
    })
    if (answer.ok) return go(answer.data.url)
    notice.textContent = answer.message
    submit.disabled = false
  })
  doc
    .getElementById("admin")!
    .replaceChildren(
      el(doc, "main", {}, [
        el(doc, "section", { class: "cms-page" }, [el(doc, "h1", {}, ["Set up this site"]), form, notice]),
      ]),
    )
}
