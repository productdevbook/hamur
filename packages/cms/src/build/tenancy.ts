import { addTemplate, addTenantSource, createResolver, type HamurContext } from "hamur/kit"
import type { ResolvedCmsOptions } from "../types.ts"
import { rowMarkdown } from "./entries.ts"

/** With `cms.tenancy`, the tenant source over `cms_domains` and `cms_tenants` and its gate; always, what the request step reads, the content store among it. */
export function setupTenancy({ tenancy, admin }: ResolvedCmsOptions, hamur: HamurContext): void {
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
  if (tenancy !== false) addTenantSource(createResolver(import.meta.url).resolve("../server/tenant-source.ts"))
}
