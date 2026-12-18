import { html, unsafeHTML, type HamurEvent } from "hamur/server"
import { NOT_A_MEMBER, adminAccess, siteActions, type CmsAction } from "./access.ts"
import { USED_INVITE, acceptInvite, inviteIsOpen } from "./invites.ts"
import type { AdminCollection, AdminConfig, AdminDeps } from "./types.ts"

/** What the prebuilt admin reads from its shell: where it is, who uses it and what it edits. */
export interface AdminState {
  /** The URL path of `cms.admin.path`, `app.baseURL` included. */
  base: string
  user: string
  /** The site-wide actions the policies let the user do; the API asks them again. */
  can: CmsAction[]
  collections: AdminCollection[]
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

const refused = (status: number, message: string) =>
  new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8", ...PRIVATE } })

/**
 * An admin page: without a session, a 302 to `<admin.path>/sign-in`, which sends to the app's sign-in page and back; a user who is
 * no member of the request's tenant, 403; a member, the shell. `<admin.path>/invite` makes the user a member first, by the token
 * of its link, or answers 400.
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
  const token = path === `${admin.path}/invite` ? (url.searchParams.get("token") ?? "") : undefined
  if (token !== undefined && !(await inviteIsOpen(deps.db(), deps.tenant(event), token)))
    return refused(400, USED_INVITE)
  if (user === undefined)
    return found(
      `${urlOf(admin.baseURL, `${admin.path}/sign-in`)}?redirect=${encodeURIComponent(`${path}${url.search}`)}`,
    )
  if (token !== undefined)
    return (await acceptInvite(deps.db(), deps.tenant(event), token, user))
      ? found(urlOf(admin.baseURL, admin.path))
      : refused(400, USED_INVITE)
  const access = await adminAccess(deps.db(), deps.tenant(event), user)
  if (access.state !== "member") return refused(403, NOT_A_MEMBER)
  const nonce = typeof event.context.nonce === "string" ? event.context.nonce : undefined
  const state: AdminState = {
    base: urlOf(admin.baseURL, admin.path),
    user: access.user,
    can: await siteActions(event, deps.tenant(event)),
    collections: admin.collections,
  }
  return new Response(adminShell(admin, state, nonce), {
    headers: { "content-type": "text/html; charset=utf-8", ...PRIVATE },
  })
}
