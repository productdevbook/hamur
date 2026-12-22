import type { HamurContext } from "hamur/kit"
import { accessRuleOf, hasPlatformFiles } from "hamur/server/internal"
import { QUERY_PATH } from "../runtime/query.ts"
import type { ContentEntry, PageEntry } from "../types.ts"

export type IsPublic = (entry: ContentEntry, file: string) => boolean

/**
 * Whether a build may write what a document says into the public file `file`: its page has no access rule, or the file has the same one
 * and the server runs it. A document of a data collection has no page.
 */
export function publicIn(hamur: Pick<HamurContext, "options" | "routeRules">): IsPublic {
  const ruleOf = accessRuleOf(hamur.routeRules, hamur.options.app.caseSensitive)
  if (ruleOf.empty) return () => true
  const alone = hasPlatformFiles(hamur)
  return (entry, file) => {
    const { path } = entry as Partial<PageEntry>
    return typeof path !== "string" || ruleOf(path, alone ? undefined : file) === undefined
  }
}

/**
 * Whether a query from the browser cannot read the document: its page is under a `basicAuth` rule that the query endpoint does not
 * share, so a browser that was let in sends no credentials with the query.
 */
export function signedIn(hamur: Pick<HamurContext, "options" | "routeRules">): (entry: ContentEntry) => boolean {
  const ruleOf = accessRuleOf(hamur.routeRules, hamur.options.app.caseSensitive)
  if (ruleOf.empty) return () => false
  return (entry) => {
    const { path } = entry as Partial<PageEntry>
    return typeof path === "string" && ruleOf(path, QUERY_PATH)?.key === "basicAuth"
  }
}

/** A stand-in for the hashed file the client build gives a chunk. */
export const chunkFile = (hamur: Pick<HamurContext, "options">): string =>
  `/${hamur.options.app.buildAssetsDir.replace(/^\/+|\/+$/g, "")}/content.js`.replace("//", "/")
