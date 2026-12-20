import { addTemplate, addTenantSource, createResolver, type HamurContext } from "hamur/kit"
import type {} from "@hamur/auth"
import type { AdminTenancy, ResolvedCmsOptions } from "../types.ts"
import { rowMarkdown } from "./entries.ts"

/** `cms.tenancy` as the admin reads it; a new site has the first plan of `cms.plans`. */
function adminTenancy({ tenancy, plans }: ResolvedCmsOptions): AdminTenancy | undefined {
  if (tenancy === false) return undefined
  const { baseDomain, signup, graceDays, dnsResolver } = tenancy
  const names = Object.keys(plans).length ? Object.keys(plans) : ["free"]
  const isolations = Object.fromEntries(names.map((name) => [name, plans[name]?.isolation ?? tenancy.isolation]))
  const plan = names[0]!
  return {
    baseDomain,
    signup,
    plan,
    plans: isolations,
    isolation: isolations[plan]!,
    graceDays,
    ...(dnsResolver === undefined ? {} : { dnsResolver }),
  }
}

/** The limits of `cms.plans` a site's writes and requests are held to, by plan. */
const planLimits = ({ plans }: ResolvedCmsOptions) =>
  Object.fromEntries(
    Object.entries(plans).map(([name, { entries, mediaBytes, users, requests, locales }]) => [
      name,
      { entries, mediaBytes, users, requests, locales },
    ]),
  )

/** With `cms.tenancy`, the tenant source over `cms_domains` and `cms_tenants`, its gate and the handoff's single-use token; always, what the request step reads, the content store among it. */
export function setupTenancy(options: ResolvedCmsOptions, hamur: HamurContext): void {
  const { tenancy, admin } = options
  const { baseURL, trailingSlash, buildAssetsDir } = hamur.options.app
  addTemplate({
    filename: "cms/tenancy",
    getContents: () =>
      [
        'import { redirect } from "#hamur/auth/guards";',
        `export const baseURL = ${JSON.stringify(baseURL)};`,
        `export const trailingSlash = ${JSON.stringify(trailingSlash)};`,
        `export const buildAssetsDir = ${JSON.stringify(buildAssetsDir)};`,
        `export const adminPath = ${JSON.stringify(admin.path)};`,
        `export const admin = ${JSON.stringify(`${baseURL.replace(/\/+$/, "")}${admin.path}`)};`,
        `export const tenancy = ${JSON.stringify(adminTenancy(options))};`,
        `export const limits = ${JSON.stringify(planLimits(options))};`,
        `export const themes = ${JSON.stringify(options.themes)};`,
        "export const login = redirect.login;",
        "",
      ].join("\n"),
  })
  addTemplate({
    filename: "cms/files",
    getContents: () =>
      [
        'import store from "#hamur/content/store";',
        "export { store };",
        `export const markdown = ${JSON.stringify(rowMarkdown(hamur))};`,
        "",
      ].join("\n"),
  })
  if (tenancy === false) return
  addTenantSource(createResolver(import.meta.url).resolve("../server/tenant-source.ts"))
  hamur.hooks.hook("auth:singleUse", (uses) => void uses.push("cms.tenancy"))
}
