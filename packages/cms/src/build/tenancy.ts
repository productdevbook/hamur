import { addTemplate, addTenantSource, createResolver, type HamurContext } from "hamur/kit"
import type {} from "@hamur/auth"
import type { AdminTenancy, ResolvedCmsOptions } from "../types.ts"
import { rowMarkdown } from "./entries.ts"

/** `cms.tenancy` as the admin reads it; a new site has the first plan of `cms.plans`. */
function adminTenancy({ tenancy, plans }: ResolvedCmsOptions): AdminTenancy | undefined {
  if (tenancy === false) return undefined
  const { baseDomain, signup, dnsResolver } = tenancy
  const plan = Object.keys(plans)[0] ?? "free"
  return {
    baseDomain,
    signup,
    plan,
    isolation: plans[plan]?.isolation ?? tenancy.isolation,
    ...(dnsResolver === undefined ? {} : { dnsResolver }),
  }
}

/** With `cms.tenancy`, the tenant source over `cms_domains` and `cms_tenants`, its gate and the handoff's single-use token; always, what the request step reads, the content store among it. */
export function setupTenancy(options: ResolvedCmsOptions, hamur: HamurContext): void {
  const { tenancy, admin } = options
  const { baseURL, trailingSlash, buildAssetsDir } = hamur.options.app
  addTemplate({
    filename: "cms/tenancy",
    getContents: () =>
      [
        `export const baseURL = ${JSON.stringify(baseURL)};`,
        `export const trailingSlash = ${JSON.stringify(trailingSlash)};`,
        `export const buildAssetsDir = ${JSON.stringify(buildAssetsDir)};`,
        `export const adminPath = ${JSON.stringify(admin.path)};`,
        `export const admin = ${JSON.stringify(`${baseURL.replace(/\/+$/, "")}${admin.path}`)};`,
        `export const tenancy = ${JSON.stringify(adminTenancy(options))};`,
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
