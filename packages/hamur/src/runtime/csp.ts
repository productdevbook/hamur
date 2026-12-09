import { CSP_REPORT_GROUP } from "../config/defaults.ts"
import type { ResolvedCsp } from "../config/types.ts"
import { cspHash, isExecutedScriptType } from "../shared/csp.ts"
import { escapeHtml } from "../shared/escape.ts"
import { leadingTags } from "./document.ts"

/** CSP3 §3.3: directives a `<meta>` policy ignores; a prerendered page's go into the header files instead. */
export const META_IGNORED_DIRECTIVES: readonly string[] = ["frame-ancestors", "report-uri", "report-to", "sandbox"]

const SCRIPT_SOURCE_DIRECTIVES = ["script-src", "script-src-elem"]
const STYLE_SOURCE_DIRECTIVES = ["style-src", "style-src-elem"]

/**
 * What one document adds to `script-src`: its nonce, or the hashes of the inline scripts Hamur and the adapter wrote and, with
 * `build.sri`, the `integrity` sources of its entry and `modulepreload` links.
 */
export interface DocumentSources {
  nonce?: string
  hashes?: readonly string[]
  /** The hashes of the inline styles the head wrote, for a `style-src` that does not allow `'unsafe-inline'`. */
  styleHashes?: readonly string[]
  integrity?: readonly string[]
}

/** The policy text of one document; `meta` leaves out what a `<meta>` policy ignores. */
export function cspPolicy(
  csp: ResolvedCsp,
  { nonce, hashes, styleHashes, integrity }: DocumentSources,
  meta = false,
): string {
  const parts: string[] = []
  for (const [name, list] of Object.entries(csp.directives)) {
    if (meta && META_IGNORED_DIRECTIVES.includes(name)) continue
    const values = new Set(list)
    if (SCRIPT_SOURCE_DIRECTIVES.includes(name)) {
      if (nonce) {
        values.add(`'nonce-${nonce}'`)
        if (csp.strictDynamic) values.add("'strict-dynamic'")
      } else {
        for (const hash of hashes ?? []) values.add(hash)
        if (csp.strictDynamic && integrity?.length) {
          for (const source of integrity) values.add(source)
          values.add("'strict-dynamic'")
        }
      }
    } else if (STYLE_SOURCE_DIRECTIVES.includes(name) && !values.has("'unsafe-inline'")) {
      if (nonce) values.add(`'nonce-${nonce}'`)
      else for (const hash of styleHashes ?? []) values.add(hash)
    }
    parts.push(values.size ? `${name} ${[...values].join(" ")}` : name)
  }
  return parts.join("; ")
}

/**
 * With `trustedTypes` on, the policy gains `require-trusted-types-for 'script'` and `trusted-types hamur`, the adapter's
 * policies, then the app's; `dev` adds `'allow-duplicates'`, since a hot update may evaluate `src/app/trusted.ts` again.
 */
export function withTrustedTypes(csp: ResolvedCsp, adapterPolicies: readonly string[] = [], dev = false): ResolvedCsp {
  if (!csp.trustedTypes) return csp
  const names = [...new Set(["hamur", ...adapterPolicies, ...csp.trustedTypes]), ...(dev ? ["'allow-duplicates'"] : [])]
  return {
    ...csp,
    directives: { ...csp.directives, "require-trusted-types-for": ["'script'"], "trusted-types": names },
  }
}

/** The directives a `<meta>` policy cannot hold, as the policy the header files and the file server send; `undefined` when there are none. */
export function headerOnlyPolicy(csp: ResolvedCsp): string | undefined {
  const parts: string[] = []
  for (const [name, list] of Object.entries(csp.directives))
    if (META_IGNORED_DIRECTIVES.includes(name)) parts.push(list.length ? `${name} ${list.join(" ")}` : name)
  return parts.length ? parts.join("; ") : undefined
}

/** `Reporting-Endpoints`, sent beside every policy header while `server.csp.report` is on. */
export function reportingEndpoints(csp: ResolvedCsp): Array<[string, string]> {
  return csp.report ? [["reporting-endpoints", `${CSP_REPORT_GROUP}="${csp.report}"`]] : []
}

export const cspHeaderName = (reportOnly: boolean): string =>
  reportOnly ? "content-security-policy-report-only" : "content-security-policy"

export function cspMetaTag(policy: string): string {
  return `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(policy)}">`
}

/** `head` with `tag` after its charset and viewport metas and `<base>`, before anything a policy governs. */
export function withCspMeta(head: string[], tag: string): string[] {
  const at = leadingTags(head)
  return [...head.slice(0, at), tag, ...head.slice(at)]
}

const SCRIPT = /<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script\s*>/gi
const ATTRIBUTE = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g

/** The text of every executed inline `<script>` in `html` (no `src`; `type` absent, `module`, `importmap` or a JavaScript MIME type). */
export function inlineScripts(html: string): string[] {
  const texts: string[] = []
  for (const [, attributes = "", text = ""] of html.matchAll(SCRIPT)) {
    let type: string | undefined
    let external = false
    for (const [, name = "", double, single, bare] of attributes.matchAll(ATTRIBUTE)) {
      const key = name.toLowerCase()
      if (key === "src") external = true
      else if (key === "type") type = double ?? single ?? bare ?? ""
    }
    if (!external && isExecutedScriptType(type)) texts.push(text)
  }
  return texts
}

/** `hamur dev`: whether `html` holds an executed inline script whose hash is not in `recorded`; it only warns, never adds a hash. */
export async function hasUnrecordedScript(html: string, recorded: ReadonlySet<string>): Promise<boolean> {
  for (const text of inlineScripts(html)) if (!recorded.has(await cspHash(text))) return true
  return false
}
