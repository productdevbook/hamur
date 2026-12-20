import type { ChangedTenant, ListedTenants, PlatformTenant } from "../src/server/admin/platform.ts"
import type { PlatformState } from "../src/server/admin/shell.ts"
import { createApi, segment, type Fetcher } from "./api.ts"
import { button, el } from "./dom.ts"
import { allSitesLink } from "./sites.ts"
import { usageLines } from "./usage.ts"

/** The platform page of the base host: the sites, 50 at a time, with plan, status, usage and domains, and nothing of what they hold. */
export function mountPlatform(doc: Document, { base }: PlatformState, fetcher: Fetcher): void {
  const api = createApi(base, fetcher)
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const body = el(doc, "tbody")
  let cursor: string | null = null
  const more = button(doc, "Load more", () => void load(cursor))
  more.element.hidden = true

  async function load(after: string | null): Promise<void> {
    more.native.disabled = true
    const answer = await api.get<ListedTenants>(
      "platform",
      after === null ? undefined : new URLSearchParams({ cursor: after }),
    )
    more.native.disabled = false
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    const { items, plans, databasePlans = [], nextCursor } = answer.data
    body.append(...items.map((tenant) => lineOf(tenant, tenant.isolation === "database" ? databasePlans : plans)))
    cursor = nextCursor
    more.element.hidden = cursor === null
  }

  function lineOf(tenant: PlatformTenant, plans: readonly string[]): HTMLElement {
    const { id, name, domains, usage } = tenant
    const change = async (
      sent: { plan: string } | { status: "active" | "suspended" } | "delete" | "remove",
    ): Promise<void> => {
      for (const control of line.querySelectorAll<HTMLButtonElement | HTMLSelectElement>("button, select"))
        control.disabled = true
      const path = `platform/${segment(id)}`
      const answer = await (sent === "delete" || sent === "remove"
        ? api.send<ChangedTenant>("DELETE", path, sent === "remove" ? { withoutExport: true } : {})
        : api.send<ChangedTenant>("PATCH", path, sent))
      if (!answer.ok) {
        line.replaceWith(lineOf(tenant, plans))
        notice.textContent = answer.message
        return
      }
      const { plan, status, removesAt, removing, usage: used, notice: more } = answer.data
      const { removesAt: _, exportFailed: __, heldTo, ...kept } = tenant
      const next = {
        ...kept,
        ...(heldTo === undefined || plan !== tenant.plan ? {} : { heldTo }),
        plan,
        status,
        ...(used ? { usage: used } : {}),
        ...(removesAt === undefined ? {} : { removesAt }),
        ...(removing ? { removing } : {}),
      }
      line.replaceWith(lineOf(next, plans))
      const done = removing
        ? `${name} is removed for good by the next cms:purge`
        : removesAt === undefined
          ? `${name} is ${status} on plan ${plan}`
          : `${name} is deleted; its data is removed after ${removesAt.slice(0, 10)}`
      notice.textContent = [done, more].filter(Boolean).join(". ")
    }
    const changes = tenant.status === "active" || tenant.status === "suspended"
    const select = el(
      doc,
      "select",
      { "aria-label": `Plan of ${name}` },
      (plans.includes(tenant.plan) ? plans : [tenant.plan, ...plans]).map((value) =>
        el(doc, "option", { value, ...(value === tenant.plan ? { selected: "" } : {}) }, [value]),
      ),
    ) as HTMLSelectElement
    select.addEventListener("change", () => void change({ plan: select.value }))
    const status = tenant.status === "active" ? "suspended" : "active"
    const label = status === "active" ? "Activate" : "Suspend"
    const move = () => {
      if (status === "active" || doc.defaultView!.confirm(`Suspend ${name}? Its visitors then get a 503.`))
        void change({ status })
    }
    const act = (text: string, run: () => void) => button(doc, text, run, { "aria-label": `${text} ${name}` }).element
    const remove = () => {
      const asked = `Delete ${name}? Its visitors then get a 404, and its content and media are removed for good after the days of grace.`
      if (doc.defaultView!.confirm(asked)) void change("delete")
    }
    const removeNow = () => {
      const asked = `Remove ${name} without an export? Its content and media are then gone for good, with no copy.`
      if (doc.defaultView!.confirm(asked)) void change("remove")
    }
    const restores = tenant.removesAt !== undefined && Date.parse(tenant.removesAt) > Date.now()
    const isStuck = tenant.removesAt !== undefined && !restores && tenant.exportFailed === true
    const state = tenant.removing
      ? `${tenant.status}, being removed`
      : tenant.removesAt === undefined
        ? tenant.status
        : isStuck
          ? `${tenant.status}, kept since its export failed`
          : `${tenant.status}, removed after ${tenant.removesAt.slice(0, 10)}`
    const line: HTMLElement = el(doc, "tr", {}, [
      el(doc, "td", {}, [`${name} (${id})`]),
      el(
        doc,
        "td",
        {},
        domains.flatMap(({ host, verified }, at) => [
          ...(at ? [", "] : []),
          // a customer's host, which a Referer of the base host would let send the visitor on to a link of its own
          verified ? el(doc, "a", { href: `https://${host}`, rel: "noreferrer" }, [host]) : `${host} (not verified)`,
        ]),
      ),
      el(doc, "td", {}, [
        changes ? select : tenant.plan,
        ...(tenant.heldTo === undefined ? [] : [` not in cms.plans; held to the limits of ${tenant.heldTo}`]),
      ]),
      el(doc, "td", {}, [state]),
      el(doc, "td", {}, [
        usageLines(usage)
          .map((line) => line.join(": "))
          .join("; "),
      ]),
      el(doc, "td", {}, [
        ...(changes ? [act(label, move), act("Delete", remove)] : []),
        ...(isStuck ? [act("Remove without an export", removeNow)] : []),
        ...(restores ? [act("Restore", () => void change({ status: "active" }))] : []),
      ]),
    ])
    return line
  }

  doc.getElementById("admin")!.replaceChildren(
    el(doc, "main", {}, [
      el(doc, "section", { class: "cms-page" }, [
        el(doc, "h1", {}, ["Sites"]),
        notice,
        el(doc, "table", { class: "cms-list" }, [
          el(doc, "thead", {}, [
            el(
              doc,
              "tr",
              {},
              ["Site", "Domains", "Plan", "Status", "Usage", ""].map((text) => el(doc, "th", { scope: "col" }, [text])),
            ),
          ]),
          body,
        ]),
        more.element,
      ]),
      allSitesLink(doc, `${base}/sites`),
    ]),
  )
  void load(null)
}
