import type { Database } from "@hamur/db"
import { html, unsafeHTML, type HamurEvent } from "hamur/server"
import { BASE_TENANT } from "hamur/server/internal"
import { listCollections } from "../collections.ts"
import { sharedOf } from "../shared.ts"
import { NOT_A_MEMBER, adminAccess, allows, siteActions, type CmsAction } from "./access.ts"
import { hasDomains } from "./domains.ts"
import { inviteFor, noInvites, openInvite } from "./invites.ts"
import { isPlatform, onBaseHost, PLATFORM_ONLY } from "./platform.ts"
import { ADMINS_SET_UP, setupFor, tellCode } from "./setup.ts"
import { offersSignup } from "./signup.ts"
import { storedSettings, timeZoneOf } from "./settings.ts"
import { shownExtensions, siteExtensions } from "./extensions.ts"
import type { AdminBlock, AdminCollection, AdminConfig, AdminDeps, AdminExtension, AdminRole } from "./types.ts"

/** What the prebuilt admin reads from its shell: where it is, who uses it and what it edits. */
export interface AdminState {
  /** The URL path of `cms.admin.path`, `app.baseURL` included. */
  base: string
  user: string
  /** The site-wide actions the policies let the user do; the API asks them again. */
  can: CmsAction[]
  /** None for a user the policies refuse `Cms::read`. */
  collections: AdminCollection[]
  /** The extensions of the site, with the pages and panels the user may open, and the script that holds their elements. */
  extensions?: { script: string; list: AdminExtension[] }
  /** The names of the app's collections the admin does not edit, whose entries are files alone; unset without one. */
  files?: string[]
  /** The components the editor inserts as blocks. */
  blocks: readonly AdminBlock[]
  /** `settings.timeZone` of the site; without one the admin reads and shows dates in UTC. */
  timeZone?: string
  /** Set where the server runs on Bun, which parses Markdown: the source of a document is edited, and only shown elsewhere. */
  markdown?: true
  /** On the admin deployment of a static site, where no preview link opens a page. */
  separate?: boolean
  /** Why no one can be invited, shown in place of the form. */
  noInvites?: string
  /** Set on a site with domains of its own, which the settings page then lists. */
  domains?: true
  /** Set where the site can be exported, which the settings page then offers. */
  exports?: true
  /** With `cms.tenancy`, the page of the user's sites on the base host; unset on a site while the base site has no `url`. */
  allSites?: string
  /** Set on the base host for a user with the platform role, whose navigation links the platform page. */
  platformRole?: true
}

/** What the prebuilt script reads on the platform page of the base host; the sites come from the API. */
export interface PlatformState {
  base: string
  platform: true
}

/** What the prebuilt script reads on the page of the user's sites of the base host; the sites come from the API. */
export interface SitesState {
  base: string
  sites: true
}

/** The state of each page the shell answers. */
export type ShellState = AdminState | InviteState | SetupState | SignupState | SitesState | PlatformState

/** What the prebuilt script reads on the page that sets the base site up; `name` is the one a setup cut short gave. */
export interface SetupState {
  base: string
  setup: { name?: string; code: boolean; sample: boolean }
}

/** What the prebuilt script reads on the signup page of the base host. */
export interface SignupState {
  base: string
  signup: { baseDomain: string }
}

/** What the prebuilt script reads on the page of an invite: its button posts the token of the page's URL. */
export interface InviteState {
  base: string
  invite: { site: string; role: AdminRole }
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

/**
 * The one HTML page every admin path answers; the prebuilt script reads `state` and renders the page of the URL. Its referrer policy goes
 * before the app's `Referrer-Policy` header, since a handoff opens only with the `Referer` of this host.
 */
export function adminShell(admin: AdminConfig, state: ShellState, nonce?: string): string {
  const title =
    "invite" in state
      ? `Join ${state.invite.site} as ${state.invite.role}`
      : "setup" in state
        ? "Set up this site"
        : "signup" in state
          ? "Create a site"
          : "platform" in state
            ? "Sites"
            : "sites" in state
              ? "Your sites"
              : "Admin"
  const json = JSON.stringify(state).replace(/</g, "\\u003c")
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${title}</title>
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

/** The page of the user's sites: a path on the base host, and elsewhere on the origin `siteOf` gives the base site, never a request's Host. */
async function allSitesURL(
  event: HamurEvent,
  { tenancy, siteOf }: AdminDeps,
  base: string,
  atBase: boolean,
): Promise<string | undefined> {
  if (atBase) return `${base}/sites`
  const url = tenancy && (await siteOf?.(event, BASE_TENANT))?.url
  return url ? `${new URL(url).origin}${base}/sites` : undefined
}

const refused = (status: number, message: string) =>
  new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8", ...PRIVATE } })

/**
 * An admin page: without a session, a 302 to `<admin.path>/sign-in`, which sends to the app's sign-in page and back; a user who is
 * no member of the request's tenant, 403, as a page of an extension is to a member without its right; a member, the shell. `<admin.path>/invite` answers the user its link was mailed to the page
 * whose button accepts, and anyone else a refusal; it writes nothing, since mail scanners open links too. `<admin.path>/signup`
 * of the base host is open to every signed-in user with `cms.tenancy.signup`, `<admin.path>/sites` there to every signed-in user and
 * `<admin.path>/platform` to the platform role, a member of the base site or not; anyone else gets 403. On another host the three are
 * paths like any the admin does not have. `<admin.path>/setup` is the wizard of a base site without a row of `cms_tenants`, where
 * `<admin.path>` sends while the site has no member; once the row is there it is a 404.
 */
export async function answerAdminPage(event: HamurEvent, deps: AdminDeps): Promise<Response> {
  const { admin } = deps
  const common: AdminDeps = { ...deps, db: () => sharedOf(deps.db()) }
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
  const isSetup = path === `${admin.path}/setup`
  const setup = isSetup || (path === admin.path && user !== undefined) ? await setupFor(event, deps, user) : undefined
  if (isSetup && setup === undefined) return refused(404, "Not Found")
  const token = path === `${admin.path}/invite` ? (url.searchParams.get("token") ?? "") : undefined
  if (token !== undefined) {
    const open = await openInvite(event, common, token)
    if (!("invite" in open)) return refused(open.status, open.message)
  }
  if (user === undefined)
    return found(
      `${urlOf(admin.baseURL, `${admin.path}/sign-in`)}?redirect=${encodeURIComponent(`${path}${url.search}`)}`,
    )
  const nonce = typeof event.context.nonce === "string" ? event.context.nonce : undefined
  const shell = (state: ShellState) =>
    new Response(adminShell(admin, state, nonce), {
      headers: { "content-type": "text/html; charset=utf-8", ...PRIVATE },
    })
  const base = urlOf(admin.baseURL, admin.path)
  if (isSetup && setup === "refused") return refused(403, ADMINS_SET_UP)
  if (typeof setup === "object") {
    const { first, ...shown } = setup
    if (isSetup) {
      if (setup.code) await tellCode(deps)
      return shell({ base, setup: shown })
    }
    if (first) return found(`${base}/setup`)
  }
  if (token !== undefined) {
    const checked = await inviteFor(event, common, token, user)
    if (!("invite" in checked)) return refused(checked.status, checked.message)
    return shell({ base, invite: { site: deps.site(event).name, role: checked.invite.role } })
  }
  if (path === `${admin.path}/signup` && offersSignup(event, deps))
    return shell({ base, signup: { baseDomain: deps.tenancy!.baseDomain } })
  const atBase = onBaseHost(event, deps)
  if (path === `${admin.path}/sites` && atBase) return shell({ base, sites: true })
  if (path === `${admin.path}/platform` && atBase)
    return (await isPlatform(deps, user)) ? shell({ base, platform: true }) : refused(403, PLATFORM_ONLY)
  const db = deps.db()
  const tenant = deps.tenant(event)
  const access = await adminAccess(db, tenant, user)
  if (access.state !== "member") return refused(403, NOT_A_MEMBER)
  const missing = noInvites(event, deps)
  const allSites = await allSitesURL(event, deps, base, atBase)
  const { settings } = await storedSettings(db, tenant)
  const timeZone = timeZoneOf(settings)
  const can = await siteActions(event, tenant)
  const reads = await allows(event, tenant, "Cms::read")
  const rights: CmsAction[] = reads ? ["Cms::read", ...can] : can
  const opened = siteExtensions(admin, settings)
    .flatMap(({ pages }) => pages)
    .find((page) => path.replace(/\/+$/, "") === `${admin.path}/${page.path}`)
  if (opened && !rights.includes(opened.can)) return refused(403, `You are not allowed to open ${opened.title}`)
  const extensions = shownExtensions(admin, settings, rights)
  const files = reads ? deps.appCollections.filter((name) => !admin.collections.some((one) => one.name === name)) : []
  return shell({
    base,
    user: access.user,
    can,
    collections: reads ? await editedCollections(deps, db, tenant) : [],
    ...(files.length ? { files } : {}),
    ...(missing === undefined ? {} : { noInvites: missing }),
    ...(extensions === undefined ? {} : { extensions }),
    blocks: deps.blocks?.list ?? [],
    ...(timeZone === undefined ? {} : { timeZone }),
    ...(hasDomains(event, deps) ? { domains: true as const } : {}),
    ...(deps.exports ? { exports: true as const } : {}),
    ...(allSites === undefined ? {} : { allSites }),
    ...(atBase && (await isPlatform(deps, user)) ? { platformRole: true as const } : {}),
    ...(deps.markdown ? { markdown: true as const } : {}),
    ...(admin.separate ? { separate: true } : {}),
  })
}
