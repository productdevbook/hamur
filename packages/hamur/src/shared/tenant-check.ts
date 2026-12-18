import { checkBoolean, isObject, show, showJson } from "../config/checks.ts"
import { BASE_TENANT, siteOrigin, TENANT_ID, tenantHost } from "./site.ts"

const TENANT_KEYS = ["id", "hosts", "url", "name", "indexable"]

/** The origin a tenant `url` such as `b.com` was meant to be, for the example in its message. */
function exampleOrigin(value: unknown): string {
  if (typeof value !== "string") return "https://example.com"
  try {
    return new URL(`https://${value.replace(/^[a-z][a-z\d+.-]*:\/\//i, "")}`).origin
  } catch {
    return "https://example.com"
  }
}

/** The problems of an `id` a tenant takes, written or by default. */
export function tenantIdProblems(id: unknown, at: string): string[] {
  if (typeof id !== "string" || !TENANT_ID.test(id)) return [`${at}.id must match ${TENANT_ID} (got ${show(id)})`]
  return id === BASE_TENANT ? [`${at}.id "${BASE_TENANT}" names the base site; choose another`] : []
}

/** The problems of one tenant entry, each starting with `at`; `id` is checked when it is set or `needsId`. */
export function tenantEntryProblems(tenant: unknown, at: string, needsId = false): string[] {
  if (!isObject(tenant) || tenant.hosts === undefined || tenant.url === undefined)
    return [`${at} must be an object with hosts and url (got ${showJson(tenant)})`]
  const problems: string[] = []
  for (const key of Object.keys(tenant)) if (!TENANT_KEYS.includes(key)) problems.push(`${at}.${key} is not an option`)
  const { hosts } = tenant
  if (!Array.isArray(hosts) || hosts.length === 0)
    problems.push(`${at}.hosts must be a non-empty array of host names (got ${showJson(hosts)})`)
  else
    Array.from(hosts).forEach((host: unknown, position) => {
      if (tenantHost(host) === undefined)
        problems.push(
          `${at}.hosts[${position}] ${show(host)} must be a host name in lower case, without a port or wildcard`,
        )
    })
  if (siteOrigin(tenant.url) === undefined)
    problems.push(`${at}.url ${show(tenant.url)} must be an origin such as "${exampleOrigin(tenant.url)}"`)
  if (tenant.name !== undefined && !(typeof tenant.name === "string" && tenant.name !== ""))
    problems.push(`${at}.name must be a non-empty string (got ${show(tenant.name)})`)
  checkBoolean(`${at}.indexable`, tenant.indexable, problems)
  if (tenant.id !== undefined || needsId) problems.push(...tenantIdProblems(tenant.id, at))
  return problems
}
