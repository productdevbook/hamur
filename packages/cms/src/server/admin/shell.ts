import type { Database } from "@hamur/db"
import { html, unsafeHTML, type HamurEvent } from "hamur/server"
import { listCollections } from "../collections.ts"
import { NOT_A_MEMBER, adminAccess } from "./access.ts"
import type { AdminCollection, AdminConfig, AdminDeps, AdminRole } from "./types.ts"

/** What the prebuilt admin reads from its shell: where it is, who uses it and what it edits. */
export interface AdminState {
  /** The URL path of `cms.admin.path`, `app.baseURL` included. */
  base: string
  user: string
  role: AdminRole
  collections: AdminCollection[]
  /** On the admin deployment of a static site, where no preview link opens a page. */
  separate?: boolean
}

const PRIVATE = { "cache-control": "private, no-store" }

/** An app path as a URL path, below `app.baseURL`. */
export const urlOf = (baseURL: string, path: string): string => `${baseURL.replace(/\/+$/, "")}${path}`

/** The app path of a request, without `app.baseURL`. */
export function appPathOf(baseURL: string, pathname: string): string {
  const base = baseURL.replace(/\/+$/, "")
  return base && (pathname === base || pathname.startsWith(`${base}/`)) ? pathname.slice(base.length) || "/" : pathname
}

const found = (location: string) => new Response(null, { status: 302, headers: { location, ...PRIVATE } })

/** `redirect` when it is a page of the admin, else the admin's first page: a sign-in never leaves it for another path. */
function backTo(admin: AdminConfig, redirect: string | null): string {
  return redirect !== null && (redirect === admin.path || redirect.startsWith(`${admin.path}/`)) ? redirect : admin.path
}

/** The collections a site's admin edits: those of `content.config.ts` with `store: "db"`, then those the site made. */
export async function editedCollections(
  { admin, appCollections }: AdminDeps,
  db: Database,
  tenant: string,
): Promise<AdminCollection[]> {
  const made = await listCollections(db, tenant, appCollections)
  return [...admin.collections, ...made.map(({ version: _, ...collection }) => collection)]
}

/** The one HTML page every admin path answers; the prebuilt script reads `state` and renders the page of the URL. */
export function adminShell(admin: AdminConfig, state: AdminState, nonce?: string): string {
  const json = JSON.stringify(state).replace(/</g, "\\u003c")
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Admin</title>
${admin.assets.styles.map((href) => html`<link rel="stylesheet" href="${href}">`)}
<script type="application/json" id="hamur-cms-admin">${unsafeHTML(json)}</script>
${admin.assets.script === undefined ? "" : html`<script type="module" src="${admin.assets.script}"${nonce === undefined ? "" : html` nonce="${nonce}"`}></script>`}
</head>
<body>
<div id="admin"></div>
</body>
</html>
`.value
}

/**
 * An admin page: without a session, a 302 to `<admin.path>/sign-in`, which sends to the app's sign-in page and back; a user who is
 * no member of the request's tenant, 403; a member, the shell.
 */
export async function answerAdminPage(event: HamurEvent, deps: AdminDeps): Promise<Response> {
  const { admin } = deps
  const url = new URL(event.request.url)
  const path = appPathOf(admin.baseURL, url.pathname)
  const user = await deps.user(event)
  if (path === `${admin.path}/sign-in`) {
    const back = backTo(admin, url.searchParams.get("redirect"))
    return found(
      user === undefined
        ? `${urlOf(admin.baseURL, deps.login)}?redirect=${encodeURIComponent(back)}`
        : urlOf(admin.baseURL, back),
    )
  }
  if (user === undefined)
    return found(
      `${urlOf(admin.baseURL, `${admin.path}/sign-in`)}?redirect=${encodeURIComponent(`${path}${url.search}`)}`,
    )
  const db = deps.db()
  const tenant = deps.tenant(event)
  const access = await adminAccess(db, tenant, user)
  if (access.state !== "member")
    return new Response(NOT_A_MEMBER, {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8", ...PRIVATE },
    })
  const nonce = typeof event.context.nonce === "string" ? event.context.nonce : undefined
  const state: AdminState = {
    base: urlOf(admin.baseURL, admin.path),
    user: access.user,
    role: access.role,
    collections: await editedCollections(deps, db, tenant),
    ...(admin.separate ? { separate: true } : {}),
  }
  return new Response(adminShell(admin, state, nonce), {
    headers: { "content-type": "text/html; charset=utf-8", ...PRIVATE },
  })
}
