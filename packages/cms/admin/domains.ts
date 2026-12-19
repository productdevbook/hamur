import type { ListedDomains } from "../src/server/admin/api.ts"
import type { AdminDomain } from "../src/server/admin/domains.ts"
import { segment, type AdminApi, type Answer } from "./api.ts"
import { button, el } from "./dom.ts"

/** The domains of the site: each with the DNS record that verifies and keeps it, the primary one named, one that went to another site marked, and the form that adds one. */
export function domainsSection({ doc, api }: { doc: Document; api: AdminApi }): {
  element: HTMLElement
  loaded: Promise<void>
} {
  const host = el(doc, "input", {
    name: "host",
    "aria-label": "Domain",
    placeholder: "www.example.com",
    required: "",
    autocapitalize: "none",
    spellcheck: "false",
  }) as HTMLInputElement
  const submit = el(doc, "button", { type: "submit" }, ["Add domain"]) as HTMLButtonElement
  const form = el(doc, "form", { class: "cms-filters" }, [el(doc, "hamur-input", {}, [host]), submit])
  const missing = el(doc, "p", { class: "cms-notice" })
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const list = el(doc, "ul", { class: "cms-domains" })

  async function load(): Promise<void> {
    const answer = await api.get<ListedDomains>("domains")
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    const { items, noResolver } = answer.data
    form.hidden = noResolver !== undefined
    missing.hidden = noResolver === undefined
    missing.textContent = noResolver ?? ""
    const primary = items.find((domain) => domain.primary)?.host ?? "no address now"
    list.replaceChildren(...items.map((domain) => row(domain, noResolver === undefined, primary)))
  }

  async function run(write: Promise<Answer<{ notice?: string }>>, done: string): Promise<void> {
    const answer = await write
    await load()
    if (!answer.ok) notice.textContent = answer.message
    else notice.textContent = answer.data.notice === undefined ? done : `${done}. ${answer.data.notice}`
  }

  function row(domain: AdminDomain, checks: boolean, primary: string): HTMLElement {
    const path = `domains/${segment(domain.host)}`
    const act = (label: string, write: () => void) =>
      button(doc, label, write, { "aria-label": `${label} ${domain.host}` }).element
    const state = domain.primary ? "Primary" : domain.verified ? "Verified" : "Not verified"
    const advice = domain.verified
      ? "Leave this DNS record in place: once it is gone, another site that shows its own takes the domain. "
      : "Add this DNS record, then press Check: "
    return el(doc, "li", {}, [
      el(doc, "strong", {}, [domain.host]),
      ` ${state}`,
      ...(domain.lostAt
        ? [
            el(doc, "p", {}, [
              `This site lost ${domain.host} on ${domain.lostAt.slice(0, 10)}: its DNS record was gone and another site showed its own. The site is at ${primary}.`,
            ]),
          ]
        : []),
      ...(domain.record
        ? [
            el(doc, "p", {}, [
              advice,
              el(doc, "code", {}, [`${domain.record.name} ${domain.record.type} "${domain.record.value}"`]),
            ]),
          ]
        : []),
      ...(!domain.verified && checks
        ? [act("Check", () => void run(api.send("POST", `${path}/check`, {}), `${domain.host} is verified`))]
        : []),
      ...(domain.verified && !domain.primary
        ? [
            act(
              "Make primary",
              () => void run(api.send("PATCH", path, { primary: true }), `${domain.host} is the primary domain`),
            ),
          ]
        : []),
      ...(domain.primary || !domain.record
        ? []
        : [
            act("Remove", () => {
              if (doc.defaultView!.confirm(`Remove ${domain.host} from this site?`))
                void run(api.send("DELETE", path, {}), `Removed ${domain.host}`)
            }),
          ]),
    ])
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault()
    const sent = host.value.trim()
    submit.disabled = true
    const answer = await api
      .send<AdminDomain>("POST", "domains", { host: sent })
      .finally(() => (submit.disabled = false))
    if (answer.ok) {
      host.value = ""
      await load()
    }
    notice.textContent = answer.ok ? `Added ${answer.data.host}` : answer.message
  })

  const element = el(doc, "section", {}, [el(doc, "h2", {}, ["Domains"]), list, missing, form, notice])
  return { element, loaded: load() }
}
