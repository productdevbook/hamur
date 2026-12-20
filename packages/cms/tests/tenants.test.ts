import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { Database } from "bun:sqlite"
import { mkdir, symlink } from "node:fs/promises"
import { basename, dirname, join } from "node:path"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { png } from "../../../tests/utils/png.ts"
import { createApp, serveOutput, type FakeApp, type ServedOutput } from "../../../tests/utils/app.ts"
import { migrate, openedDatabases, readMigrations, runDbCommand } from "../../db/src/cli.ts"
import { runWrangler, serveWrangler, WRANGLER } from "../../../tests/utils/wrangler.ts"
import { parse } from "../../hamur/src/shared/serialize.ts"

const PACKAGES = join(import.meta.dir, "../..")
const TIMEOUT = 240_000
const KEY = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
const ORIGIN = "https://base.test"
const NOW = "2026-12-18T00:00:00.000Z"
const PICTURE = png(8, 4)
/** A photo of more than one part of an R2 upload, with the place it was taken, and the same without it. */
const [PHOTO, CLEANED] = (() => {
  const exif = Buffer.concat([Buffer.from([0xff, 0xe1, 0, 24]), Buffer.from("Exif\0\0 41.0082N 28.9784E".slice(0, 22))])
  const scan = Buffer.alloc(11_000_000, 0x5a)
  for (let at = 0; at < scan.length; at += 256) scan.set([0xff, 0], at)
  const rest = [
    Buffer.from([0xff, 0xc0, 0, 11, 8, 0, 4, 0, 8, 1, 1, 0x11, 0, 0xff, 0xda, 0, 8, 1, 1, 0, 0, 0x3f, 0]),
    ...[scan, Buffer.from([0xff, 0xd9])],
  ]
  const start = Buffer.from([0xff, 0xd8])
  return [Buffer.concat([start, exif, ...rest, exif]), Buffer.concat([start, ...rest])] as const
})()

/** One site of the deployment: its host, the words only its data holds and the user who administers it. */
interface Site {
  id: string
  host: string
  mark: string
  user: string
  token: string
  invite: string
  preview: string
  hash: string
  /** The id of its webhook. */
  hook: string
  /** A picture of its media library. */
  media: string
  /** An upload that waits for its bytes, and the signed URL they are sent to. */
  upload: string
  uploadURL: string
}

const site = (id: string, host: string, mark: string, user: string): Site => ({
  id,
  host,
  mark,
  user,
  token: "",
  invite: "",
  preview: "",
  hash: "",
  hook: "",
  media: "",
  upload: "",
  uploadURL: "",
})

/** The tables a request of the admin may write, read back by the app's own route. */
const TABLES = [
  "cms_entries",
  "cms_revisions",
  "cms_retries",
  "cms_collections",
  "cms_menus",
  "cms_redirects",
  "cms_invites",
  "cms_memberships",
  "cms_tenants",
  "cms_domains",
  "cms_media",
  "cms_media_uploads",
  "cms_submissions",
  "cms_comments",
  "cms_comment_authors",
]

const hookHost = (site: Site) => "hook-" + site.id + ".test"
const hookSecret = (id: string) => "whsec_" + btoa(("key-of-" + id).padEnd(32, "k"))

/** What no answer of a site's host may hold of another site: its words, its ids, its collection, its files, the token of its domains and its webhook. */
const secretsOf = (site: Site) =>
  [
    site.mark,
    "only-" + site.id,
    "events" + site.id,
    "claim-of-" + site.id,
    site.hash,
    site.media,
    site.upload,
    hookHost(site),
    site.hook,
  ].filter(Boolean)

/** A request, and whose credentials it carries when it is sent to a host that is not the one they were made on. */
interface Ask {
  path: string
  method?: string
  json?: unknown
  /** The bytes of a picture, sent in place of "json". */
  picture?: true
  /** "host" (the default under the admin) is the session of the host asked, "owner" the session of the site the request is made for, copied to another host, "user" the one of the owner's user as signed in on the host asked. */
  session?: "host" | "owner" | "user" | "none"
  /** An access token: the owner's, or with "host" the one of the host asked. */
  bearer?: true | "host"
  /** Which host the "origin" header names: the owner's, as a page of the owner's site that was sent to another host would. */
  origin?: "owner"
  /** The user whose session "user" carries, when it is not the owner's. */
  as?: string
  /** A browser's request for a page. */
  html?: true
}

/**
 * A route and what it answers. Each item that adds a route adds its rows here, and nothing else: the suite sends every row to every host,
 * twice (the second time the caches hold the first answer), and fails on an answer that holds a word, id or host of another site.
 */
type Runtime = "bun" | "cloudflare"
type Isolation = "rows" | "database"

interface Row {
  route: string
  /** The request that names the owner's data. A row that is shared names none, so every host gets the same one. */
  ask: (owner: Site) => Ask
  shared?: boolean
  /** The ids of the sites the row asks and is asked for, where the others have no such route. Default every site. */
  on?: string[]
  /** The status the owner's host answers (every host's, when the row is shared). Default 200. */
  own?: number
  /** The status another host answers to the owner's request. Default the same as "own". */
  other?: number
  /** What the other host's answer says. */
  says?: string
  /** What the answer of the site it is made for holds, headers included. */
  shows?: (site: Site) => string
  /** The answer holds addresses, so another site's host is a secret too. */
  hosts?: boolean
  /** A runtime where the row cannot hold, with the reason; it is listed as skipped under that name, never dropped. */
  skipped?: Partial<Record<Runtime, string>>
  /** A write that must be refused: the database is the same after it, and the owner's own answer is not asked. */
  refused?: boolean
}

const admin = (path: string) => "/admin/api/" + path
/** Without the apostrophe, which an HTML error page escapes. */
const BASE_ONLY = "admin is made on the base host only"
const FOREIGN_LINK =
  "This link was not opened from your list of sites. Open the site's admin from there, or sign in on this site."
const only = (site: Site) => "only-" + site.id
const NO_FILE = "in the media library of this site"

/** The sites signup made, which have domains of their own. */
const SIGNED_UP = ["s", "mu"]

const API = "/api/_cms/"
const FOREIGN = { token: "This token is not valid for this site", session: "Unauthorized" }

/** The writes of the API on what only the owner has, and what a host answers its own token and session. */
const API_WRITES: Array<{ route: string; ask: (owner: Site) => Ask; says: string }> = [
  {
    route: "POST /api/_cms/events<own>",
    ask: (o) => ({ path: API + "events" + o.id, method: "POST", json: { id: "taken", data: { title: "Taken" } } }),
    says: "no collection",
  },
  {
    route: "PATCH /api/_cms/posts/<own>",
    ask: (o) => ({ path: API + "posts/" + only(o), method: "PATCH", json: { version: 2, data: { title: "Taken" } } }),
    says: "does not exist",
  },
  ...(["publish", "unpublish", "restore"] as const).map((action) => ({
    route: "POST /api/_cms/posts/<own>/" + action,
    ask: (o: Site): Ask => ({ path: API + "posts/" + only(o) + "/" + action, method: "POST", json: { version: 2 } }),
    says: "does not exist",
  })),
  {
    route: "POST /api/_cms/posts/<own>/schedule",
    ask: (o) => ({ path: API + "posts/" + only(o) + "/schedule", method: "POST", json: { version: 2, until: null } }),
    says: "does not exist",
  },
  {
    route: "POST /api/_cms/posts/<own>/review",
    ask: (o) => ({
      path: API + "posts/" + only(o) + "/review",
      method: "POST",
      json: { version: 2, review: "requested" },
    }),
    says: "does not exist",
  },
  ...["", "?purge=1"].map((query) => ({
    route: "DELETE /api/_cms/posts/<own>" + query,
    ask: (o: Site): Ask => ({ path: API + "posts/" + only(o) + query, method: "DELETE", json: { version: 2 } }),
    says: "does not exist",
  })),
  ...["complete", "cancel"].map((action) => ({
    route: "POST /api/_cms/media/<own upload>/" + action,
    ask: (o: Site): Ask => ({ path: API + "media/" + o.upload + "/" + action, method: "POST", json: {} }),
    says: NO_FILE,
  })),
  {
    route: "POST /api/_cms/media for the place of <own>",
    ask: (o) => ({
      path: API + "media",
      method: "POST",
      json: { name: "taken.png", type: "image/png", bytes: PICTURE.length, replaces: o.media },
    }),
    says: NO_FILE,
  },
]

const API_CREATE: (typeof API_WRITES)[number] = {
  route: "POST /api/_cms/posts",
  ask: () => ({ path: API + "posts", method: "POST", json: { id: "taken", data: { title: "Taken" } } }),
  says: "",
}

/** Every write of the API with the owner's credentials on another host, and with that host's own for what only the owner has. */
const API_WRITE_ROWS: Row[] = [
  ...[API_CREATE, ...API_WRITES].flatMap(({ route, ask }): Row[] => [
    {
      route: route + " with the owner's token",
      ask: (o) => ({ ...ask(o), bearer: true }),
      other: 401,
      says: FOREIGN.token,
      refused: true,
    },
    {
      route: route + " with the owner's token beside this host's session",
      ask: (o) => ({ ...ask(o), bearer: true, session: "host" }),
      other: 401,
      says: FOREIGN.token,
      refused: true,
    },
    {
      route: route + " with the owner's session",
      ask: (o) => ({ ...ask(o), session: "owner" }),
      other: 401,
      says: FOREIGN.session,
      refused: true,
    },
    {
      route: route + " as the owner's user signed in on this host",
      ask: (o) => ({ ...ask(o), session: "user" }),
      other: 403,
      says: "You are not a member of this site.",
      refused: true,
    },
    {
      route: route + " from the owner's origin",
      ask: (o) => ({ ...ask(o), session: "host", origin: "owner" }),
      other: 403,
      says: "Cross-origin request blocked",
      refused: true,
    },
  ]),
  ...API_WRITES.flatMap(({ route, ask, says }): Row[] => [
    {
      route: route + " with this host's token",
      ask: (o) => ({ ...ask(o), bearer: "host" }),
      other: 404,
      says,
      refused: true,
    },
    {
      route: route + " with this host's session",
      ask: (o) => ({ ...ask(o), session: "host" }),
      other: 404,
      says,
      refused: true,
    },
  ]),
]

/** The reads of the API with ?drafts=1: what a host answers its own credentials, and the owner's on another host. */
const API_DRAFT_ROWS: Row[] = [
  ...["posts", "posts/hello", "posts/draft"].flatMap((path): Row[] => [
    {
      route: "GET /api/_cms/" + path + "?drafts=1 with this host's token",
      ask: () => ({ path: API + path + "?drafts=1", bearer: "host" }),
      shared: true,
      shows: (s) => s.mark,
    },
    {
      route: "GET /api/_cms/" + path + "?drafts=1 with this host's session",
      ask: () => ({ path: API + path + "?drafts=1", session: "host" }),
      shared: true,
      shows: (s) => s.mark,
    },
    {
      route: "GET /api/_cms/" + path + "?drafts=1 with the owner's token",
      ask: () => ({ path: API + path + "?drafts=1", bearer: true }),
      other: 401,
      says: FOREIGN.token,
      shows: (s) => s.mark,
    },
    {
      route: "GET /api/_cms/" + path + "?drafts=1 with the owner's session",
      ask: () => ({ path: API + path + "?drafts=1", session: "owner" }),
      other: 401,
      says: FOREIGN.session,
      shows: (s) => s.mark,
    },
    {
      route: "GET /api/_cms/" + path + "?drafts=1 as the owner's user signed in on this host",
      ask: () => ({ path: API + path + "?drafts=1", session: "user" }),
      other: 403,
      says: "You are not a member of this site.",
      shows: (s) => s.mark,
    },
    {
      route: "GET /api/_cms/" + path + "?drafts=1 without a session",
      ask: () => ({ path: API + path + "?drafts=1" }),
      shared: true,
      own: 401,
    },
  ]),
  ...[
    { name: "posts/<own>", path: (o: Site) => "posts/" + only(o), says: "no entry" },
    { name: "events<own>", path: (o: Site) => "events" + o.id, says: "no collection" },
    { name: "events<own>/hello", path: (o: Site) => "events" + o.id + "/hello", says: "no collection" },
  ].flatMap(({ name, path, says }): Row[] => [
    {
      route: "GET /api/_cms/" + name + "?drafts=1 with this host's token",
      ask: (o) => ({ path: API + path(o) + "?drafts=1", bearer: "host" }),
      other: 404,
      says,
      shows: (s) => s.mark,
    },
    {
      route: "GET /api/_cms/" + name + "?drafts=1 with the owner's token",
      ask: (o) => ({ path: API + path(o) + "?drafts=1", bearer: true }),
      other: 401,
      says: FOREIGN.token,
      shows: (s) => s.mark,
    },
  ]),
  {
    route: "GET /api/_cms/posts with the owner's token reads as a visitor",
    ask: () => ({ path: API + "posts", bearer: true }),
    shows: (s) => s.mark,
  },
]

/** A collection only members read, which every site has under one name, so a grant of one site must open nothing on another. */
const CLOSED_ROWS: Row[] = [
  {
    route: "GET /api/_cms/plans with this host's session",
    ask: () => ({ path: API + "plans", session: "host" }),
    shared: true,
    shows: (s) => "Plan " + s.mark,
  },
  {
    route: "GET /api/_cms/plans with this host's token",
    ask: () => ({ path: API + "plans", bearer: "host" }),
    shared: true,
    shows: (s) => "Plan " + s.mark,
  },
  {
    route: "GET /api/_cms/plans with the owner's token",
    ask: () => ({ path: API + "plans", bearer: true }),
    other: 401,
    says: FOREIGN.token,
    shows: (s) => "Plan " + s.mark,
  },
  {
    route: "GET /api/_cms/plans with the owner's session",
    ask: () => ({ path: API + "plans", session: "owner" }),
    says: "\n\n[]",
    shows: (s) => "Plan " + s.mark,
  },
  {
    route: "GET /api/_cms/plans as the owner's user signed in on this host",
    ask: () => ({ path: API + "plans", session: "user" }),
    says: "\n\n[]",
    shows: (s) => "Plan " + s.mark,
  },
  {
    route: "GET /api/_cms/plans without a session",
    ask: () => ({ path: API + "plans" }),
    shared: true,
    shows: () => "\n\n[]",
  },
]

const ROWS: Row[] = [
  ...API_WRITE_ROWS,
  ...API_DRAFT_ROWS,
  ...CLOSED_ROWS,
  { route: "GET admin/api/dashboard", ask: () => ({ path: admin("dashboard") }), shared: true, shows: (s) => s.mark },
  { route: "GET admin/api/c/posts", ask: () => ({ path: admin("c/posts") }), shared: true, shows: (s) => s.mark },
  {
    route: "GET admin/api/c/posts/hello",
    ask: () => ({ path: admin("c/posts/hello") }),
    shared: true,
    shows: (s) => s.mark,
  },
  {
    route: "GET admin/api/c/posts/draft",
    ask: () => ({ path: admin("c/posts/draft") }),
    shared: true,
    shows: (s) => s.mark,
  },
  {
    route: "GET admin/api/c/posts/<own>",
    ask: (o) => ({ path: admin("c/posts/" + only(o)) }),
    other: 404,
    says: "no entry",
    shows: (s) => s.mark,
  },
  {
    route: "GET admin/api/c/events<own>",
    ask: (o) => ({ path: admin("c/events" + o.id) }),
    other: 404,
    says: "no collection",
    shows: (s) => s.mark,
  },
  {
    route: "GET admin/api/collections",
    ask: () => ({ path: admin("collections") }),
    shared: true,
    shows: (s) => "events" + s.id,
  },
  {
    route: "GET admin/api/forms/ask<own>",
    ask: (o) => ({ path: admin("forms/ask" + o.id) }),
    other: 404,
    says: "no form",
  },
  {
    route: "DELETE admin/api/forms/ask<own>",
    ask: (o) => ({ path: admin("forms/ask" + o.id), method: "DELETE", json: { status: "all" } }),
    other: 404,
    says: "no form",
    refused: true,
  },
  { route: "GET admin/api/comments", ask: () => ({ path: admin("comments") }), shared: true, shows: (s) => s.mark },
  {
    route: "PATCH admin/api/comments/<own id>",
    ask: (o) => ({ path: admin("comments/" + only(o)), method: "PATCH", json: { status: "spam" } }),
    other: 404,
    says: "This comment is not there any more",
    refused: true,
  },
  {
    route: "DELETE admin/api/comments/<own id>",
    ask: (o) => ({ path: admin("comments/" + only(o)), method: "DELETE", json: {} }),
    other: 404,
    says: "This comment is not there any more",
    refused: true,
  },
  { route: "GET admin/api/menus", ask: () => ({ path: admin("menus") }), shared: true, shows: (s) => s.mark },
  { route: "GET admin/api/redirects", ask: () => ({ path: admin("redirects") }), shared: true, shows: (s) => only(s) },
  { route: "GET admin/api/invites", ask: () => ({ path: admin("invites") }), shared: true, shows: (s) => s.mark },
  { route: "GET admin/api/settings", ask: () => ({ path: admin("settings") }), shared: true, shows: (s) => s.mark },
  {
    route: "GET admin/api/settings, its webhooks",
    ask: () => ({ path: admin("settings") }),
    shared: true,
    shows: (s) => JSON.stringify({ id: s.hook, url: "https://" + hookHost(s) + "/in", events: ["published"] }),
  },
  {
    route: "PATCH admin/api/settings with the id of the owner's webhook",
    ask: (o) => ({
      path: admin("settings"),
      method: "PATCH",
      json: { version: 1, webhooks: [{ id: o.hook, url: "https://taken.test/in", events: ["published"] }] },
    }),
    other: 422,
    says: "settings.webhooks[0].id is not a webhook of this site",
    refused: true,
  },
  {
    route: "PATCH admin/api/settings with webhooks as the owner's user signed in on this host",
    ask: () => ({
      path: admin("settings"),
      method: "PATCH",
      json: {
        version: 1,
        webhooks: [{ url: "https://taken.test/in", secret: hookSecret("taken"), events: ["published"] }],
      },
      session: "user",
    }),
    other: 403,
    says: "You are not a member of this site.",
    refused: true,
  },
  {
    route: "the webhooks a publish was queued for",
    ask: () => ({ path: "/test/deliveries" }),
    shared: true,
    shows: (s) => JSON.stringify({ entry: "hooked", webhook: s.id + "/" + s.hook }),
  },
  {
    route: "PATCH admin/api/c/posts/<own>",
    ask: (o) => ({
      path: admin("c/posts/" + only(o)),
      method: "PATCH",
      json: { version: 2, data: { title: "Taken" } },
    }),
    other: 404,
    says: "does not exist",
    refused: true,
  },
  {
    route: "POST admin/api/c/posts/<own>/publish",
    ask: (o) => ({ path: admin("c/posts/" + only(o) + "/publish"), method: "POST", json: { version: 2 } }),
    other: 404,
    says: "does not exist",
    refused: true,
  },
  {
    route: "POST admin/api/c/posts/<own>/unpublish",
    ask: (o) => ({ path: admin("c/posts/" + only(o) + "/unpublish"), method: "POST", json: { version: 2 } }),
    other: 404,
    says: "does not exist",
    refused: true,
  },
  {
    route: "POST admin/api/c/posts/<own>/schedule",
    ask: (o) => ({
      path: admin("c/posts/" + only(o) + "/schedule"),
      method: "POST",
      json: { version: 2, until: null },
    }),
    other: 404,
    says: "does not exist",
    refused: true,
  },
  {
    route: "POST admin/api/c/posts/<own>/review",
    ask: (o) => ({
      path: admin("c/posts/" + only(o) + "/review"),
      method: "POST",
      json: { version: 2, review: "requested" },
    }),
    other: 404,
    says: "does not exist",
    refused: true,
  },
  {
    route: "POST admin/api/c/posts/<own>/preview",
    ask: (o) => ({ path: admin("c/posts/" + only(o) + "/preview"), method: "POST", json: { path: "/test/view" } }),
    other: 404,
    says: "no entry",
    refused: true,
  },
  {
    route: "DELETE admin/api/c/posts/<own>",
    ask: (o) => ({ path: admin("c/posts/" + only(o)), method: "DELETE", json: { version: 2 } }),
    other: 404,
    says: "does not exist",
    refused: true,
  },
  {
    route: "POST admin/api/c/events<own>",
    ask: (o) => ({ path: admin("c/events" + o.id), method: "POST", json: { id: "taken", data: { title: "Taken" } } }),
    other: 404,
    says: "no collection",
    refused: true,
  },
  {
    route: "DELETE admin/api/collections/events<own>",
    ask: (o) => ({ path: admin("collections/events" + o.id), method: "DELETE", json: { version: 1 } }),
    other: 404,
    says: "no collection",
    refused: true,
  },
  {
    route: "GET admin/api/media",
    ask: () => ({ path: admin("media") }),
    shared: true,
    shows: (s) => s.media,
  },
  {
    route: "GET admin/api/media/<own>",
    ask: (o) => ({ path: admin("media/" + o.media) }),
    other: 404,
    says: NO_FILE,
    shows: (s) => s.mark + ".png",
  },
  {
    route: "POST admin/api/media for the place of <own>",
    ask: (o) => ({
      path: admin("media"),
      method: "POST",
      json: { name: "taken.png", type: "image/png", bytes: PICTURE.length, replaces: o.media },
    }),
    other: 404,
    says: NO_FILE,
    refused: true,
  },
  {
    route: "POST admin/api/media as the owner's user signed in on this host",
    ask: () => ({
      path: admin("media"),
      method: "POST",
      json: { name: "taken.png", type: "image/png", bytes: PICTURE.length },
      session: "user",
    }),
    other: 403,
    says: "You are not a member of this site.",
    refused: true,
  },
  {
    route: "POST admin/api/media/<own upload>/complete",
    ask: (o) => ({ path: admin("media/" + o.upload + "/complete"), method: "POST", json: {} }),
    other: 404,
    says: NO_FILE,
    refused: true,
  },
  {
    route: "POST admin/api/media/<own upload>/cancel",
    ask: (o) => ({ path: admin("media/" + o.upload + "/cancel"), method: "POST", json: {} }),
    other: 404,
    says: NO_FILE,
    refused: true,
  },
  {
    route: "PATCH admin/api/media/<own>",
    ask: (o) => ({ path: admin("media/" + o.media), method: "PATCH", json: { alt: "Taken" } }),
    other: 404,
    says: NO_FILE,
    refused: true,
  },
  {
    route: "DELETE admin/api/media/<own>",
    ask: (o) => ({ path: admin("media/" + o.media), method: "DELETE", json: { confirm: true } }),
    other: 404,
    says: NO_FILE,
    refused: true,
  },
  {
    route: "PUT /_hamur/cms/media/<own upload> with the owner's signed URL",
    ask: (o) => ({ path: o.uploadURL, method: "PUT", picture: true }),
    other: 403,
    says: "Invalid or expired link",
    refused: true,
  },
  {
    route: "GET /_hamur/cms/media/<own>",
    ask: (o) => ({ path: "/_hamur/cms/media/" + o.media }),
    own: 302,
    other: 404,
    says: "Blob not found",
    shows: (s) => "location: /_hamur/cms/media/" + s.media + ".1.png",
  },
  {
    route: "GET /_hamur/cms/media/<own>.<version>.<ext>",
    ask: (o) => ({ path: "/_hamur/cms/media/" + o.media + ".1.png" }),
    other: 404,
    says: "Blob not found",
    shows: () => "content-type: image/png",
  },
  {
    route: "GET /_hamur/image/<modifiers>/_hamur/cms/media/<own>.<version>.<ext>",
    ask: (o) => ({ path: "/_hamur/image/w_256/_hamur/cms/media/" + o.media + ".1.png.webp" }),
    other: 404,
    says: "not found",
    shows: () => "content-type: image/webp",
    skipped: { cloudflare: "the image endpoint needs Bun.Image" },
  },
  {
    route: "GET /api/_cms/media?id=<own>",
    ask: (o) => ({ path: "/api/_cms/media?id=" + o.media }),
    other: 200,
    says: '":null}',
    shows: (s) => "/_hamur/cms/media/" + s.media + ".1.png",
  },
  {
    route: "useMedia in a server route",
    ask: (o) => ({ path: "/test/media?id=" + o.media }),
    other: 204,
    shows: (s) => "/_hamur/cms/media/" + s.media + ".1.png",
  },
  {
    route: "POST admin/api/invites/accept",
    ask: (o) => ({ path: admin("invites/accept"), method: "POST", json: { token: o.invite } }),
    other: 400,
    says: "This invite is used, cancelled or expired. Ask for a new one.",
    refused: true,
  },
  {
    route: "GET admin/api/dashboard as the owner's user signed in on this host",
    ask: () => ({ path: admin("dashboard"), session: "user" }),
    other: 403,
    says: "You are not a member of this site.",
  },
  {
    route: "PATCH admin/api/c/posts/<own> as the owner's user signed in on this host",
    ask: (o) => ({
      path: admin("c/posts/" + only(o)),
      method: "PATCH",
      json: { version: 2, data: { title: "Taken" } },
      session: "user",
    }),
    other: 403,
    says: "You are not a member of this site.",
    refused: true,
  },
  {
    route: "POST admin/api/c/posts from the owner's origin",
    ask: () => ({
      path: admin("c/posts"),
      method: "POST",
      json: { id: "taken", data: { title: "Taken" } },
      origin: "owner",
    }),
    other: 403,
    says: "Cross-origin request blocked",
    refused: true,
  },
  {
    route: "GET admin/api/dashboard with the owner's session",
    ask: () => ({ path: admin("dashboard"), session: "owner" }),
    other: 401,
    says: FOREIGN.session,
  },
  {
    route: "GET /test/me with the owner's session",
    ask: () => ({ path: "/test/me", session: "owner" }),
    other: 204,
  },
  {
    route: "GET /test/whoami with the owner's token",
    ask: () => ({ path: "/test/whoami", session: "none", bearer: true }),
    other: 401,
    says: "This token is not valid for this site",
  },
  { route: "GET /api/_cms/posts", ask: () => ({ path: "/api/_cms/posts" }), shared: true, shows: (s) => s.mark },
  {
    route: "GET /api/_cms/posts/hello",
    ask: () => ({ path: "/api/_cms/posts/hello" }),
    shared: true,
    shows: (s) => s.mark,
  },
  {
    route: "GET /api/_cms/posts/<own>",
    ask: (o) => ({ path: "/api/_cms/posts/" + only(o) }),
    other: 404,
    says: "no entry",
    shows: (s) => s.mark,
  },
  { route: "GET /api/_cms/posts/draft", ask: () => ({ path: "/api/_cms/posts/draft" }), shared: true, own: 404 },
  {
    route: "GET /api/_cms/events<own>",
    ask: (o) => ({ path: "/api/_cms/events" + o.id }),
    other: 404,
    says: "no collection",
    shows: (s) => s.mark,
  },
  {
    route: "GET /api/_cms/events<own>/hello",
    ask: (o) => ({ path: "/api/_cms/events" + o.id + "/hello" }),
    other: 404,
    says: "no collection",
    shows: (s) => s.mark,
  },
  {
    route: "queryCollection in a server route",
    ask: () => ({ path: "/test/posts" }),
    shared: true,
    shows: (s) => s.mark,
  },
  {
    route: "GET /api/_content/posts",
    ask: () => ({ path: "/api/_content/posts" }),
    shared: true,
    shows: (s) => s.mark,
  },
  {
    route: "POST /api/graphql",
    ask: () => ({ path: "/api/graphql", method: "POST", json: { query: "{ posts { title } }" } }),
    shared: true,
    shows: (s) => s.mark,
  },
  { route: "GET /hello.md", ask: () => ({ path: "/hello.md" }), shared: true, shows: (s) => s.mark },
  { route: "GET /<own>.md", ask: (o) => ({ path: "/" + only(o) + ".md" }), other: 200, shows: (s) => s.mark },
  {
    route: "GET /sitemap.xml",
    ask: () => ({ path: "/sitemap.xml" }),
    shared: true,
    hosts: true,
    shows: (s) => "https://" + s.host + "/hello",
  },
  { route: "GET /llms.txt", ask: () => ({ path: "/llms.txt" }), shared: true, shows: (s) => s.mark },
  { route: "GET /llms-full.txt", ask: () => ({ path: "/llms-full.txt" }), shared: true, shows: (s) => s.mark },
  { route: "GET /feed.xml", ask: () => ({ path: "/feed.xml" }), shared: true, shows: (s) => s.mark },
  {
    route: "GET /_hamur/cms/search/posts.<hash>.json",
    ask: (o) => ({ path: "/_hamur/cms/search/posts." + o.hash + ".json" }),
    other: 404,
    shows: (s) => s.mark,
  },
  {
    route: "useComments in a server route",
    ask: () => ({ path: "/test/comments?id=hello" }),
    shared: true,
    shows: (s) => "Comment " + s.mark,
  },
  {
    route: "useComments of an entry only the owner has",
    ask: (o) => ({ path: "/test/comments?id=" + only(o) }),
    says: '{"count":0,"items":[]}',
    shows: (s) => "Comment " + s.mark,
  },
  {
    route: "useTenant in a server route, its theme",
    ask: () => ({ path: "/test/theme" }),
    shared: true,
    shows: (s) => "theme-" + s.id,
  },
  { route: "useMenu in a server route", ask: () => ({ path: "/test/menu" }), shared: true, shows: (s) => s.mark },
  { route: "GET / (the page's payload)", ask: () => ({ path: "/", html: true }), shared: true, shows: (s) => s.hash },
  { route: "a handler with cache", ask: () => ({ path: "/test/cached" }), shared: true, shows: (s) => s.mark },
  { route: "a route rule with swr", ask: () => ({ path: "/test/swr" }), shared: true, shows: (s) => s.mark },
  {
    route: "GET <old path> of a redirect",
    ask: (o) => ({ path: "/old-" + o.id }),
    own: 301,
    other: 200,
    shows: (s) => only(s),
  },
  {
    route: "GET admin/api/domains",
    ask: () => ({ path: admin("domains") }),
    shared: true,
    on: SIGNED_UP,
    shows: (s) => "hamur-verify=claim-of-" + s.id,
  },
  {
    route: "GET admin/api/domains of a site that has none of its own",
    ask: () => ({ path: admin("domains") }),
    shared: true,
    on: ["a", "base"],
    own: 404,
  },
  {
    route: "POST admin/api/domains/<own>/check of a domain both sites added",
    ask: (o) => ({ path: admin("domains/" + o.host + "/check"), method: "POST", json: {} }),
    on: SIGNED_UP,
    other: 409,
    says: "is the domain of another site, whose TXT record is still at",
    refused: true,
  },
  {
    route: "PATCH admin/api/domains/only-<own>.test",
    ask: (o) => ({ path: admin("domains/" + only(o) + ".test"), method: "PATCH", json: { primary: true } }),
    on: SIGNED_UP,
    other: 404,
    says: "on this site",
    refused: true,
  },
  {
    route: "DELETE admin/api/domains/only-<own>.test",
    ask: (o) => ({ path: admin("domains/" + only(o) + ".test"), method: "DELETE", json: {} }),
    on: SIGNED_UP,
    other: 404,
    says: "on this site",
    refused: true,
  },
  {
    route: "GET /_hamur/cms/domains/check of the owner's domain",
    ask: (o) => ({ path: "/_hamur/cms/domains/check?domain=" + only(o) + ".test" }),
    on: SIGNED_UP,
  },
  {
    route: "GET /_hamur/cms/domains/check of a domain that is added and not verified",
    ask: () => ({ path: "/_hamur/cms/domains/check?domain=added.test" }),
    shared: true,
    own: 404,
  },
  {
    route: "GET admin/api/members",
    ask: () => ({ path: admin("members") }),
    shared: true,
    shows: (s) => '"id":"' + s.user + '"',
  },
  {
    route: "GET admin/api/members as the owner's user signed in on this host",
    ask: () => ({ path: admin("members"), session: "user" }),
    other: 403,
    says: "You are not a member of this site.",
  },
  {
    route: "PATCH admin/api/members/<the owner's user>",
    ask: (o) => ({ path: admin("members/" + o.user), method: "PATCH", json: { role: "editor" } }),
    other: 404,
    says: "no member",
    refused: true,
  },
  {
    route: "DELETE admin/api/members/<the owner's user>",
    ask: (o) => ({ path: admin("members/" + o.user), method: "DELETE", json: {} }),
    other: 404,
    says: "no member",
    refused: true,
  },
  {
    route: "GET admin/api/sites on the host of a site",
    ask: () => ({ path: admin("sites") }),
    shared: true,
    hosts: true,
    on: ["a", ...SIGNED_UP],
    own: 404,
  },
  {
    route: "GET admin/api/sites on the base host",
    ask: () => ({ path: admin("sites") }),
    shared: true,
    hosts: true,
    on: ["base"],
    shows: (s) => '"host":"' + s.host + '"',
  },
  {
    route: "POST admin/api/sites/<own>/handoff on the host of a site",
    ask: (o) => ({ path: admin("sites/" + o.id + "/handoff"), method: "POST", json: {} }),
    hosts: true,
    on: ["a", ...SIGNED_UP],
    own: 404,
  },
  {
    route: "GET admin/api/platform on the host of a site",
    ask: () => ({ path: admin("platform") }),
    shared: true,
    hosts: true,
    on: ["a", ...SIGNED_UP],
    own: 404,
  },
  {
    route: "GET admin/api/platform as an admin of the base site",
    ask: () => ({ path: admin("platform") }),
    shared: true,
    hosts: true,
    on: ["base"],
    own: 403,
  },
  {
    route: "PATCH admin/api/platform/s on the host of a site",
    ask: () => ({ path: admin("platform/s"), method: "PATCH", json: { status: "suspended" } }),
    shared: true,
    on: ["a", ...SIGNED_UP],
    own: 404,
  },
  {
    route: "PATCH admin/api/platform/s as an admin of the base site",
    ask: () => ({ path: admin("platform/s"), method: "PATCH", json: { status: "suspended" } }),
    shared: true,
    on: ["base"],
    own: 403,
  },
  {
    route: "DELETE admin/api/platform/s on the host of a site",
    ask: () => ({ path: admin("platform/s"), method: "DELETE", json: {} }),
    shared: true,
    on: ["a", ...SIGNED_UP],
    own: 404,
  },
  {
    route: "DELETE admin/api/platform/s as an admin of the base site",
    ask: () => ({ path: admin("platform/s"), method: "DELETE", json: {} }),
    shared: true,
    on: ["base"],
    own: 403,
  },
  { route: "GET admin/api/exports", ask: () => ({ path: admin("exports") }), shared: true },
  {
    route: "GET admin/api/exports with the owner's token, which lacks the scope",
    ask: () => ({ path: admin("exports"), bearer: true }),
    own: 403,
    other: 401,
    says: FOREIGN.token,
    shows: () => "cms:export",
  },
  {
    route: "POST admin/api/exports as the owner's user signed in on this host",
    ask: () => ({ path: admin("exports"), method: "POST", json: {}, session: "user" }),
    other: 403,
    says: "You are not a member of this site.",
    refused: true,
  },
  {
    route: "GET admin/api/exports/<own>/<name> without its signature",
    ask: (o) => ({ path: admin("exports/" + o.id + "/2026-12-18T10-00-00-000Z.tar.gz") }),
    on: ["a", ...SIGNED_UP],
    own: 403,
    other: 404,
  },
  {
    route: "POST admin/api/signup on the host of a site",
    ask: () => ({ path: admin("signup"), method: "POST", json: { name: "Taken", slug: "taken" } }),
    shared: true,
    on: ["a", ...SIGNED_UP],
    own: 404,
  },
  {
    route: "handoffURL on the host of a site, with a session made there",
    ask: (o) => ({ path: "/test/handoff", method: "POST", json: { to: o.id }, session: "owner" }),
    on: ["a", ...SIGNED_UP],
    own: 403,
    says: BASE_ONLY,
    shows: () => BASE_ONLY,
  },
  { route: "$fetch in a server route", ask: () => ({ path: "/test/inner" }), shared: true, shows: (s) => s.mark },
  {
    route: "$fetch with serverCache in a server route",
    ask: () => ({ path: "/test/inner-cached" }),
    shared: true,
    shows: (s) => s.mark,
  },
  {
    route: "the url, name and indexable of the site in a handler with cache",
    ask: () => ({ path: "/test/site" }),
    shared: true,
    hosts: true,
    shows: (s) => '"url":"https://' + s.host + '"',
  },
  {
    route: "the CDN tag of a site's answer",
    ask: () => ({ path: "/test/swr" }),
    shared: true,
    shows: (s) => (s.id === "base" ? s.mark : "hamur:tenant:" + s.id),
    skipped: { bun: "no CDN reads a tag", cloudflare: "no CDN reads a tag" },
  },
  {
    route: "a preview link of the owner's draft",
    ask: (o) => ({ path: o.preview, session: "none" }),
    other: 204,
    shows: (s) => "Draft " + s.mark,
  },
]

const lines = (...parts: string[]) => parts.join("\n") + "\n"

const CONTENT_CONFIG = lines(
  'import { defineCollection, defineContentConfig } from "@hamur/content"',
  'const title = { type: "object", properties: { title: { type: "string" } }, required: ["title"] }',
  "const schema = {",
  '  "~standard": {',
  "    version: 1,",
  '    vendor: "test",',
  "    validate: (value) =>",
  '      typeof value?.title === "string" ? { value } : { issues: [{ message: "Expected a string", path: [{ key: "title" }] }] },',
  "    jsonSchema: { input: () => title, output: () => title },",
  "  },",
  "}",
  'export default defineContentConfig({ collections: { posts: defineCollection({ type: "page", store: "db", expose: true, schema }) } })',
)

/** The tokens in the TXT records of each name: "moved.test" is in the hands of "mu" now, and "s.test" and "mu.test" show those of both sites. */
const RECORDS: Record<string, string[]> = {
  "_hamur.s.test": ["claim-of-s", "claim-of-mu"],
  "_hamur.mu.test": ["claim-of-mu", "claim-of-s"],
  "_hamur.only-s.test": ["claim-of-s"],
  "_hamur.moved.test": ["claim-of-mu"],
}

const SERVER_FILES: Record<string, string> = {
  "server/index.ts": lines(
    'import { defineServer } from "hamur/server"',
    'import { resolver } from "./resolver.ts"',
    'export { handoff, login, me, rows, seen, token, whoami } from "./session.ts"',
    'export { cached, comments, inner, innerCached, media, menu, posts, site, swr, theme, view } from "./content.ts"',
    'export { deliveries } from "./deliveries.ts"',
    "export default defineServer({ plugins: [resolver] })",
  ),
  // the DNS-over-HTTPS resolver of the config, which holds the TXT records of RECORDS
  "server/resolver.ts": lines(
    'import { definePlugin } from "hamur/server"',
    "const records = " + JSON.stringify(RECORDS),
    "export const resolver = definePlugin(() => {",
    "  const real = globalThis.fetch",
    "  globalThis.fetch = (input, init) => {",
    "    const url = new URL(input instanceof Request ? input.url : String(input))",
    '    if (url.host !== "dns.test") return real(input, init)',
    '    const name = url.searchParams.get("name")',
    "    const found = records[name]",
    "    const answers = (found ?? []).map((token) => ({ name, type: 16, data: JSON.stringify('hamur-verify=' + token) }))",
    "    return Promise.resolve(Response.json({ Status: found ? 0 : 3, Answer: answers }))",
    "  }",
    "})",
  ),
  "server/session.ts": lines(
    'import { requireAccessToken } from "@hamur/auth/middleware"',
    'import { createAccessToken, getUserSession, setUserSession } from "@hamur/auth/server"',
    'import { handoffURL } from "@hamur/cms/server"',
    'import { openDatabase, useDatabase } from "@hamur/db/server"',
    'import { defineHandler, getRequestURL, useSiteConfig } from "hamur/server"',
    'import { files } from "./site-files.ts"',
    'export const login = defineHandler({ route: "/test/login", method: "POST", raw: true, async handler(_, { event }) {',
    "  const { user } = await event.request.json()",
    "  await setUserSession(event, { user: { id: user } })",
    "  return { user }",
    "} })",
    'export const handoff = defineHandler({ route: "/test/handoff", method: "POST", raw: true, async handler(_, { event }) {',
    "  const { to } = await event.request.json()",
    "  return { url: await handoffURL(event, to) }",
    "} })",
    'export const seen = defineHandler({ route: "/test/seen", method: "GET", handler: (_, { event }) => ({',
    '  origin: getRequestURL(event).origin, url: event.request.url, host: event.request.headers.get("host"),',
    "  headers: Object.fromEntries([...event.request.headers].filter(([name]) => /^(origin|referer|sec-fetch-.*|x-forwarded-.*)$/.test(name))),",
    "  tenant: useSiteConfig(event).tenant, siteUrl: useSiteConfig(event).url,",
    "}) })",
    'export const me = defineHandler({ route: "/test/me", method: "GET", handler: async (_, { event }) => (await getUserSession(event)).user ?? null })',
    'export const rows = defineHandler({ route: "/test/rows", method: "GET", handler: async () => {',
    '  const own = files.map((path) => openDatabase("rows of " + path, { connector: "bun-sqlite", path }))',
    "  const found = []",
    "  for (const db of [useDatabase(), ...own]) for (const table of " + JSON.stringify(TABLES) + ") {",
    '    const text = "select * from " + table + " order by 1, 2, 3"',
    "    found.push(await db.sql(Object.assign([text], { raw: [text] })))",
    "  }",
    "  return found",
    "} })",
    'export const token = defineHandler({ route: "/test/token", method: "POST", raw: true, handler: (_, { event }) => createAccessToken(event, { name: "suite", scopes: ["read"] }) })',
    'export const whoami = defineHandler({ route: "/test/whoami", method: "GET", middleware: [requireAccessToken], handler: (_, { context }) => ({ user: context.user.id }) })',
  ),
  "server/content.ts": lines(
    'import { queryCollection } from "@hamur/content/server"',
    'import { useComments, useMedia, useMenu, useTenant } from "@hamur/cms/server"',
    'import { $fetch, defineHandler, useSiteConfig } from "hamur/server"',
    'const titles = async (event) => (await queryCollection(event, "posts").select("title").all()).map((entry) => entry.title).sort()',
    'export const posts = defineHandler({ route: "/test/posts", method: "GET", handler: (_, { event }) => titles(event) })',
    'export const cached = defineHandler({ route: "/test/cached", method: "GET", cache: { maxAge: 60 }, handler: (_, { event }) => titles(event) })',
    'export const inner = defineHandler({ route: "/test/inner", method: "GET", handler: () => $fetch("/test/posts") })',
    'export const innerCached = defineHandler({ route: "/test/inner-cached", method: "GET", handler: () => $fetch("/test/posts", { serverCache: { maxAge: 60 } }) })',
    'export const site = defineHandler({ route: "/test/site", method: "GET", cache: { maxAge: 60 }, handler: (_, { event }) => {',
    "  const { url, name, indexable } = useSiteConfig(event)",
    "  return { url, name, indexable }",
    "} })",
    'export const menu = defineHandler({ route: "/test/menu", method: "GET", handler: (_, { event }) => useMenu(event, "main") })',
    'export const theme = defineHandler({ route: "/test/theme", method: "GET", handler: async (_, { event }) => (await useTenant(event))?.settings.theme ?? null })',
    'export const comments = defineHandler({ route: "/test/comments", method: "GET", cache: { maxAge: 60 }, handler: (_, { event }) => useComments(event, { collection: "posts", id: event.url.searchParams.get("id") }) })',
    'export const media = defineHandler({ route: "/test/media", method: "GET", handler: (_, { event }) => useMedia(event, event.url.searchParams.get("id")) })',
    'export const swr = defineHandler({ route: "/test/swr", method: "GET", handler: (_, { event }) => titles(event) })',
    'export const view = defineHandler({ route: "/test/view", method: "GET", handler: async (_, { event }) =>',
    '  (await queryCollection(event, "posts").all()).find((entry) => entry.id === "draft")?.title ?? null })',
  ),
  "server/deliveries.ts": lines(
    'import { useDatabase } from "@hamur/db/server"',
    'import { defineHandler, useSiteConfig } from "hamur/server"',
    'export const deliveries = defineHandler({ route: "/test/deliveries", method: "GET", handler: async (_, { event }) =>',
    '  await useDatabase().sql`select entry, webhook from test_deliveries where site = ${useSiteConfig(event).tenant ?? "base"} order by entry, webhook` })',
  ),
  // in place of the module's own: it runs for each delivery the queue took, keeps it and fails it before its request
  "server/notifications/cms/entry.ts": lines(
    'import { useDatabase } from "@hamur/db/server"',
    'import { defineNotification } from "@hamur/notifications/server"',
    'const input = { "~standard": { version: 1, vendor: "test", validate: (value) => ({ value }) } }',
    "export default defineNotification({ input, webhook: async (body, to) => {",
    "  await useDatabase().run`insert into test_deliveries (site, entry, webhook) values (${body.site}, ${body.id}, ${to.id})`",
    '  throw new Error("the suite posts to no host")',
    "} })",
  ),
  "server/db/migrations/0002_deliveries.sql": lines(
    "create table test_deliveries (site text not null, entry text not null, webhook text not null);",
  ),
  "server/cms-users.ts": lines(
    'import type { CmsUsers } from "@hamur/cms/server"',
    'export default ((ids) => ids.map((id) => ({ id, email: id + "@a.test", emailVerified: true, platform: id === "pia" }))) satisfies CmsUsers',
  ),
  "server/token-user.ts": lines('export default async (id) => ({ id, role: "member" })'),
  "server/db/migrations/0001_access_tokens.sql": lines(
    "create table access_tokens (",
    "  id text primary key, user_id text not null, name text not null, token_hash text not null, scopes text not null,",
    "  expires_at text, last_used_at text, created_at text not null",
    ");",
    "alter table access_tokens add column tenant_id text;",
  ),
}

/** The sites that have a database of their own with `isolation: "database"`: those made at run time. */
const MADE = ["s", "mu", "n", "z"]
const siteFile = (database: string, id: string) => join(dirname(database), "tenants", id + ".sqlite")

const CONFIG = (runtime: Runtime, database: string, isolation: Isolation) =>
  lines(
    ...["content", "db", "auth", "blob", "seo", "notifications", "cms", "image"].map(
      (name) => "import " + name + " from " + JSON.stringify(join(PACKAGES, name, "src/index.ts")),
    ),
    "import { dbStorage } from " + JSON.stringify(join(PACKAGES, "db/src/storage/define.ts")),
    "import { defineConfig } from " + JSON.stringify(join(PACKAGES, "hamur/src/config/use.ts")),
    "export default defineConfig(() => ({",
    '  framework: "html",',
    "  preset: " + JSON.stringify(runtime) + ",",
    '  site: { url: "https://base.test", name: "Base", description: "The base site", tenants: [{ id: "a", hosts: ["a.test"], url: "https://a.test", name: "Alpha" }] },',
    "  server: { graphql: true },",
    '  routeRules: { "/test/swr": { swr: 60 } },',
    ...(runtime === "cloudflare"
      ? ['  storage: { "cache:tags": dbStorage({}), data: dbStorage({}), session: dbStorage({}) },']
      : []),
    "  use: [",
    '    content({ api: { rest: true, graphql: true }, raw: true, llms: { title: "Base", description: "All of it", sections: [{ title: "Posts", collection: "posts" }] } }),',
    runtime === "cloudflare"
      ? '    db({ connections: { default: { connector: "d1", binding: "DB" } } }),'
      : '    db({ connections: { default: { connector: "bun-sqlite", path: ' + JSON.stringify(database) + " } } }),",
    '    auth({ redirect: { login: "/enter" }, accessTokens: { user: "server/token-user.ts" } }),',
    "    blob(),",
    "    seo(),",
    "    notifications(),",
    '    cms({ users: "server/cms-users.ts", search: { collections: ["posts"] }, themes: ["theme-a", "theme-s", "theme-mu", "theme-base"], tenancy: { baseDomain: "sites.test", dnsResolver: "https://dns.test/query", isolation: ' +
      JSON.stringify(isolation) +
      ", dataDir: " +
      JSON.stringify(join(dirname(database), "tenants")) +
      " } }),",
    ...(runtime === "bun" ? ["    image({ widths: [256] }),"] : []),
    "  ],",
    "}))",
  )

const WRANGLER_JSON = JSON.stringify({
  d1_databases: [{ binding: "DB", database_name: "suite", database_id: "00000000-0000-0000-0000-000000000000" }],
  r2_buckets: [{ binding: "BLOB", bucket_name: "suite" }],
})

const quoted = (value: string) => "'" + value.replaceAll("'", "''") + "'"

/** The rows no admin request writes: the sites of the CMS's own tables, the members, and one invite for each site. */
function seedSql(sites: Site[], isolation: Isolation): string {
  const rows: string[] = []
  for (const [id, name, status, settings] of [
    ["a", "Alpha", "active", "{}"],
    ["s", "Sigma", "active", "{}"],
    ["mu", "Sigma", "active", "{}"],
    ["n", "Sigma", "active", '{"indexable":false}'],
    ["base", "Base", "active", "{}"],
    ["z", "Zeta", "suspended", "{}"],
  ] as const)
    rows.push(
      "insert into cms_tenants (id, slug, name, plan, status, settings, created_at, isolation) values (" +
        [id, id, name, "free", status, settings, NOW, MADE.includes(id) ? isolation : "rows"].map(quoted).join(", ") +
        ");",
    )
  for (const [host, id, state] of [
    ["s.test", "s", "primary"],
    ["mu.test", "mu", "primary"],
    ["n.test", "n", "primary"],
    ["z.test", "z", "primary"],
    ["only-s.test", "s", "verified"],
    ["only-mu.test", "mu", "verified"],
    ["moved.test", "s", "verified"],
    ["moved.test", "mu", "added"],
    ["mu.test", "s", "added"],
    ["s.test", "mu", "added"],
    ["added.test", "s", "added"],
  ] as const)
    rows.push(
      "insert into cms_domains (host, tenant_id, verify_token, verified_at, is_primary) values (" +
        [host, id, "claim-of-" + id].map(quoted).join(", ") +
        (state === "added" ? ", null" : ", " + quoted(NOW)) +
        (state === "primary" ? ", 1);" : ", 0);"),
    )
  for (const [id, user, role] of [
    ["a", "ada", "admin"],
    ["s", "sam", "admin"],
    ["mu", "mia", "admin"],
    ["base", "bea", "admin"],
    ["a", "gus", "editor"],
    ["s", "gus", "author"],
  ])
    rows.push(
      "insert into cms_memberships (tenant_id, user_id, role, created_at) values (" +
        [id, user, role, NOW].map(quoted).join(", ") +
        ");",
    )
  for (const site of sites) {
    const hash = new Bun.CryptoHasher("sha256").update(site.invite).digest("hex")
    rows.push(
      "insert into cms_invites (tenant_id, token_hash, email, role, invited_by, expires_at) values (" +
        [site.id, hash, site.mark + "@x.test", "editor", site.user, new Date(Date.now() + 3_600_000).toISOString()]
          .map(quoted)
          .join(", ") +
        ");",
    )
    if (isolation === "rows" || !MADE.includes(site.id)) rows.push(commentsSql(site))
  }
  return rows.join("\n") + "\n"
}

/** A comment on an entry every site has, and one on an entry only `site` has. */
const commentsSql = (site: Site) =>
  ["hello", only(site)]
    .map(
      (entry) =>
        "insert into cms_comments (tenant_id, id, collection, entry_id, author_name, body, status, created_at) values (" +
        [site.id, entry, "posts", entry, site.mark, JSON.stringify(["root", {}, ["p", {}, "Comment " + site.mark]])]
          .concat("approved", NOW)
          .map(quoted)
          .join(", ") +
        ");",
    )
    .join("\n")

const RUNTIMES: Array<[Runtime, Isolation]> = [
  ["bun", "rows"],
  ["bun", "database"],
]
if (WRANGLER) RUNTIMES.push(["cloudflare", "rows"])
else if (process.env.HAMUR_TEST_WRANGLER_REQUIRED === "1")
  throw new Error("HAMUR_TEST_WRANGLER is not set, and HAMUR_TEST_WRANGLER_REQUIRED=1 requires it")

for (const [runtime, isolation] of RUNTIMES) {
  describe(isolation === "rows" ? runtime : runtime + ', isolation "database"', () => {
    /** A is on the config list, S and M are rows of the CMS's own tables as a signup writes them, and BASE is the site no tenant owns. */
    const A = site("a", "a.test", "alphamark", "ada")
    const S = site("s", "s.test", "sigmamark", "sam")
    const M = site("mu", "mu.test", "muonmark", "mia")
    const BASE = site("base", "base.test", "basemark", "bea")
    const SITES = [A, S, M, BASE]
    for (const site of SITES) site.invite = (site.id + "-").padEnd(43, "t")

    let app: FakeApp
    let server: Pick<ServedOutput, "origin" | "stop">
    let database: string
    const cookies = new Map<string, string>()

    /** A request as the browser of site "host" sends it, with the credentials "ask" names; a redirect is answered, not followed. */
    async function send(owner: Site, host: Site, ask: Ask): Promise<{ status: number; text: string }> {
      const headers: Record<string, string> = { host: host.host, ...(ask.html ? { accept: "text/html" } : {}) }
      const mode = ask.session ?? (ask.path.startsWith("/admin/") ? "host" : "none")
      if (mode === "owner") headers.cookie = cookies.get(owner.user + "@" + owner.host)!
      if (mode === "host") headers.cookie = cookies.get(host.user + "@" + host.host)!
      if (mode === "user") headers.cookie = cookies.get((ask.as ?? owner.user) + "@" + host.host)!
      if (ask.bearer) headers.authorization = "Bearer " + (ask.bearer === "host" ? host : owner).token
      if (ask.json !== undefined) {
        headers["content-type"] = "application/json"
        headers.origin = "https://" + (ask.origin === "owner" ? owner.host : host.host)
      }
      if (ask.picture) {
        headers["content-type"] = "image/png"
        headers.origin = "https://" + host.host
      }
      const response = await fetch(server.origin + ask.path, {
        method: ask.method ?? "GET",
        redirect: "manual",
        headers,
        ...(ask.picture ? { body: PICTURE } : ask.json === undefined ? {} : { body: JSON.stringify(ask.json) }),
      })
      const header = [...response.headers].map(([name, value]) => name + ": " + value)
      return { status: response.status, text: header.join("\n") + "\n\n" + (await response.text()) }
    }

    const call = (host: Site, path: string, init: { method?: string; json?: unknown } = {}) =>
      send(host, host, { path, session: "host", ...init })

    const jsonOf = (answer: { text: string }) =>
      JSON.parse(answer.text.slice(answer.text.indexOf("\n\n") + 2)) as Record<string, any>

    async function signIn(user: string, host: string): Promise<void> {
      const response = await fetch(server.origin + "/test/login", {
        method: "POST",
        headers: { host, "content-type": "application/json" },
        body: JSON.stringify({ user }),
      })
      expect(response.status).toBe(200)
      cookies.set(
        user + "@" + host,
        response.headers
          .getSetCookie()
          .map((cookie) => cookie.split(";")[0])
          .join("; "),
      )
    }

    /** A write of the site's own admin that must succeed. */
    async function write(
      site: Site,
      method: string,
      path: string,
      json: unknown,
      status: number,
    ): Promise<Record<string, any>> {
      const answer = await call(site, admin(path), { method, json })
      const failed = answer.status !== status
      const seen = failed
        ? "\nthe app saw: " + (await send(site, site, { path: "/test/seen", session: "none" })).text
        : ""
      expect([site.id, method, path, answer.status, failed ? answer.text + seen : ""]).toEqual([
        site.id,
        method,
        path,
        status,
        "",
      ])
      return jsonOf(answer)
    }

    const md = (words: string) => ["root", {}, ["p", {}, words]]

    async function seed(site: Site): Promise<void> {
      const entries: Array<[id: string, title: string, published: boolean]> = [
        ["hello", "Hello " + site.mark, true],
        [only(site), "Only " + site.mark, true],
        ["draft", "Draft " + site.mark, false],
      ]
      for (const [id, title, published] of entries) {
        await write(
          site,
          "POST",
          "c/posts",
          { id, path: "/" + id, data: { title }, body: md("Words " + site.mark) },
          201,
        )
        if (published) await write(site, "POST", "c/posts/" + id + "/publish", { version: 1 }, 200)
      }
      const events = "events" + site.id
      const schema = { type: "object", properties: { title: { type: "string" } }, required: ["title"] }
      await write(site, "POST", "collections", { name: events, type: "page", schema }, 201)
      await write(
        site,
        "POST",
        "c/" + events,
        { id: "hello", path: "/" + events + "/hello", data: { title: "Event " + site.mark } },
        201,
      )
      await write(site, "POST", "c/" + events + "/hello/publish", { version: 1 }, 200)
      await write(site, "POST", "collections", { name: "plans", type: "page", schema, read: "policy" }, 201)
      await write(site, "POST", "c/plans", { id: "plan", path: "/plan", data: { title: "Plan " + site.mark } }, 201)
      await write(site, "POST", "c/plans/plan/publish", { version: 1 }, 200)
      const form = { type: "object", "x-hamur-cms": "form", properties: { message: { type: "string" } } }
      await write(site, "POST", "collections", { name: "ask" + site.id, type: "data", schema: form }, 201)
      await write(
        site,
        "POST",
        "menus",
        { name: "main", items: [{ label: "Menu " + site.mark, url: "https://x.test" }] },
        201,
      )
      await write(site, "POST", "redirects", { from: "/old-" + site.id, to: "/" + only(site), status: 301 }, 201)
      const { version } = await write(site, "GET", "settings", undefined, 200)
      const saved = await write(
        site,
        "PATCH",
        "settings",
        {
          version,
          feeds: [{ path: "/feed.xml", collections: ["posts"], title: "Feed " + site.mark }],
          comments: { collections: ["posts"], guests: true },
          theme: "theme-" + site.id,
          webhooks: [{ url: "https://" + hookHost(site) + "/in", secret: hookSecret(site.id), events: ["published"] }],
        },
        200,
      )
      site.hook = saved.webhooks[0].id
      await write(
        site,
        "POST",
        "c/posts",
        { id: "hooked", path: "/hooked", data: { title: "Hooked " + site.mark } },
        201,
      )
      await write(site, "POST", "c/posts/hooked/publish", { version: 1 }, 200)
      const reserve = (name: string) =>
        write(site, "POST", "media", { name, type: "image/png", bytes: PICTURE.length }, 201)
      const picture = await reserve(site.mark + ".png")
      const sent = await send(site, site, { path: picture.uploadURL, method: "PUT", picture: true })
      expect([site.id, sent.status, sent.status === 204 ? "" : sent.text]).toEqual([site.id, 204, ""])
      site.media = (await write(site, "POST", "media/" + picture.id + "/complete", {}, 200)).id
      const waiting = await reserve("waiting-" + site.mark + ".png")
      site.upload = waiting.id
      site.uploadURL = waiting.uploadURL
      const link = new URL(
        (await write(site, "POST", "c/posts/draft/preview", { path: "/test/view" }, 200)).url,
        "https://x.test",
      )
      site.preview = link.pathname + link.search
      const made = await call(site, "/test/token", { method: "POST", json: {} })
      expect(made.status).toBe(200)
      site.token = jsonOf(made).token
    }

    /** The hash of the site's search index once the task that builds it has run. */
    async function searchHash(site: Site): Promise<string> {
      const until = Date.now() + 60_000
      for (;;) {
        const html = await (
          await fetch(server.origin + "/", { headers: { host: site.host, accept: "text/html" } })
        ).text()
        const payload = /id="__hamur_payload"[^>]*>(.*?)<\/script>/s.exec(html)
        const hash = payload
          ? (parse(payload[1]!) as { modules: { cms: { search: { posts: string | null } } } }).modules.cms.search.posts
          : null
        if (hash) {
          const file = await fetch(server.origin + "/_hamur/cms/search/posts." + hash + ".json", {
            headers: { host: site.host },
          })
          if (file.status === 200 && ((await file.json()) as { terms: string[] }).terms.includes(site.mark)) return hash
        }
        if (Date.now() > until) throw new Error("the search index of " + site.id + " was not built")
        await Bun.sleep(250)
      }
    }

    /** Resolves once the publish of the site's entry "hooked" was queued for its webhook. */
    async function delivered(site: Site): Promise<void> {
      for (const until = Date.now() + 60_000; Date.now() < until; await Bun.sleep(250)) {
        const { text } = await send(site, site, { path: "/test/deliveries" })
        if (text.includes('"hooked"') && text.includes(site.hook)) return
      }
      throw new Error("the webhook of " + site.id + " was not queued")
    }

    /** Every row of the tables a request of the admin may write, read by the app's own route. */
    async function stored(): Promise<unknown> {
      return (await fetch(server.origin + "/test/rows", { headers: { host: BASE.host } })).json()
    }

    /** Resolves once every write before it is announced, which moves `announced_version` after the write was answered. */
    async function announced(): Promise<void> {
      for (const until = Date.now() + 60_000; Date.now() < until; await Bun.sleep(100)) {
        const rows = ((await stored()) as Array<Array<{ version: number; announced_version?: number }>>).flat()
        if (rows.every((row) => row.announced_version === undefined || row.announced_version >= row.version)) return
      }
      throw new Error("an entry was not announced")
    }

    /** The built app, its database migrated and seeded, and the server of the runtime. */
    async function start(): Promise<void> {
      app = await createApp({
        "app/pages/index.ts": lines(
          'import { useSearchCollection } from "@hamur/content/html"',
          'export default () => "home " + useSearchCollection("posts").status',
        ),
        "app/pages/[...slug].ts": 'export default () => "app page"',
        "content.config.ts": CONTENT_CONFIG,
        ...SERVER_FILES,
        ...(runtime === "cloudflare" ? { "wrangler.json": WRANGLER_JSON } : {}),
      })
      database = join(app.root, ".data/site.sqlite")
      await app.write("hamur.config.ts", CONFIG(runtime, database, isolation))
      const files = isolation === "database" ? MADE.map((id) => siteFile(database, id)) : []
      await app.write("server/site-files.ts", "export const files: string[] = " + JSON.stringify(files) + "\n")
      await mkdir(join(app.root, "node_modules/@hamur"), { recursive: true })
      for (const name of ["adapter-html", "auth", "blob", "content", "cms", "db", "image", "notifications"])
        await symlink(join(PACKAGES, name), join(app.root, "node_modules/@hamur", name))
      if (runtime === "bun") {
        await mkdir(join(app.root, ".data"), { recursive: true })
        const migrating = await createContext({ rootDir: app.root })
        expect(await runDbCommand({ command: "migrate", out: () => {} }, migrating)).toBe(0)
        const migrations = await readMigrations(join(PACKAGES, "cms/migrations/sqlite"), "cms")
        const opened = openedDatabases(migrating)
        for (const path of files) {
          const own = opened.open(path, { connector: "bun-sqlite", path })
          await own.exec(`create table _hamur_cms_site as select '${basename(path, ".sqlite")}' as id`)
          await migrate(own, migrations)
          const site = SITES.find(({ id }) => siteFile(database, id) === path)
          if (site) await own.exec(commentsSql(site))
        }
        await opened.close()
        await migrating.hooks.callHook("close")
        const sqlite = new Database(database)
        sqlite.exec(seedSql(SITES, isolation))
        sqlite.close()
        await build(await createContext({ rootDir: app.root }))
        server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY, HAMUR_ORIGIN: ORIGIN })
      } else {
        await build(await createContext({ rootDir: app.root }))
        const config = [".output/wrangler.json"].flatMap((path) => ["--config", path])
        await runWrangler(app.root, ["d1", "migrations", "apply", "DB", "--local", ...config])
        await app.write("seed.sql", seedSql(SITES, isolation))
        await runWrangler(app.root, ["d1", "execute", "DB", "--local", "--file", "seed.sql", ...config])
        const vars = "HAMUR_KEY=" + KEY + "\nHAMUR_ORIGIN=" + ORIGIN + "\n"
        await app.write(".output/.dev.vars", vars)
        await app.write(".dev.vars", vars)
        server = await serveWrangler(app.root, "cloudflare", { upstreamProtocol: "https" })
      }
      for (const site of SITES) for (const host of SITES) await signIn(site.user, host.host)
      for (const site of SITES) await signIn("gus", site.host)
      await signIn("pia", BASE.host)
      for (const site of SITES) await seed(site)
      expect(((await stored()) as unknown[][])[0]!.length).toBeGreaterThan(0)
      const hashes = await Promise.all(SITES.map(searchHash))
      SITES.forEach((site, index) => (site.hash = hashes[index]!))
      await Promise.all(SITES.map(delivered))
    }

    beforeAll(start, TIMEOUT)

    afterAll(async () => {
      await server?.stop()
      await app?.cleanup()
    })

    /** The words, ids and hosts of the sites other than "host" that its answer holds, and the secret of any webhook, its own too, but for those the request itself names. */
    function crossed(host: Site, row: Row, ask: Ask, text: string): string[] {
      const named = ask.path + JSON.stringify(ask.json ?? "")
      return SITES.filter((site) => site !== host)
        .flatMap((site) => [...secretsOf(site), ...(row.hosts ? [site.host] : [])])
        .concat(SITES.map(({ id }) => hookSecret(id)))
        .filter((secret) => !named.includes(secret) && text.includes(secret))
    }

    describe("every route, on every host", () => {
      for (const row of ROWS) {
        const reason = row.skipped?.[runtime]
        const it = reason ? test.skip : test
        it(reason ? row.route + " (" + runtime + ": " + reason + ")" : row.route, async () => {
          const sites = SITES.filter(({ id }) => row.on?.includes(id) ?? true)
          const before = row.refused ? await stored() : undefined
          for (const round of [1, 2])
            for (const owner of row.shared ? sites.slice(0, 1) : sites)
              for (const host of sites) {
                const ask = row.ask(owner)
                const mine = row.shared || host === owner
                if (mine && row.refused) continue
                const answer = await send(owner, host, ask)
                const label = [round, row.route, "request of " + owner.id + " to " + host.id, answer.status]
                const wanted = mine ? (row.own ?? 200) : (row.other ?? row.own ?? 200)
                expect(answer.status, label.join(" ")).toBe(wanted)
                if (!mine && row.says) expect(answer.text, label.join(" ")).toContain(row.says)
                if (mine && row.shows) expect(answer.text, label.join(" ")).toContain(row.shows(host))
                expect(crossed(host, row, ask, answer.text), label.join(" ")).toEqual([])
              }
          if (before) expect(await stored()).toEqual(before)
        })
      }
    })

    if (isolation === "database")
      test("what a site holds is in its own database alone, and the shared one has its members and domains", () => {
        const tenantsOf = (path: string, table: string) => {
          const sqlite = new Database(path, { readonly: true })
          const rows = sqlite
            .query<{ tenant_id: string }, []>("select distinct tenant_id from " + table + " order by tenant_id")
            .all()
          sqlite.close()
          return rows.map(({ tenant_id }) => tenant_id)
        }
        for (const table of [
          "cms_entries",
          "cms_revisions",
          "cms_collections",
          "cms_redirects",
          "cms_media",
          "cms_comments",
        ]) {
          expect([table, tenantsOf(database, table)]).toEqual([table, ["a", "base"]])
          for (const id of ["s", "mu"]) expect([table, tenantsOf(siteFile(database, id), table)]).toEqual([table, [id]])
        }
        for (const table of ["cms_tenants", "cms_domains", "cms_memberships", "cms_invites"]) {
          const sqlite = new Database(siteFile(database, "s"), { readonly: true })
          const rows = sqlite.query("select * from " + table).all()
          sqlite.close()
          expect([table, rows]).toEqual([table, []])
        }
        expect(tenantsOf(database, "cms_domains")).toContain("s")
      })

    describe("a host no site owns, and a site that is suspended", () => {
      const ask = (host: string, path: string) =>
        fetch(server.origin + path, { headers: { host, accept: "text/html" }, redirect: "manual" })

      test("an unowned host is 404 on every path, with none of the base site's content", async () => {
        for (const path of [
          "/",
          "/hello.md",
          "/llms.txt",
          "/sitemap.xml",
          "/api/_cms/posts",
          "/api/_content/posts",
          "/admin/api/dashboard",
        ]) {
          const answer = await ask("nobody.test", path)
          expect([path, answer.status, answer.headers.get("cache-control")]).toEqual([path, 404, "no-store"])
          expect(await answer.text()).toBe("No site answers at this address.")
        }
      })

      test("a suspended site is 503 on every path, and a site beside it is not", async () => {
        for (const path of ["/", "/hello.md", "/llms.txt", "/sitemap.xml", "/api/_cms/posts", "/api/_content/posts"]) {
          const answer = await ask("z.test", path)
          expect([path, answer.status, answer.headers.get("retry-after")]).toEqual([path, 503, "3600"])
          expect(await answer.text()).toBe("This site is suspended.")
        }
        expect((await ask("a.test", "/hello.md")).status).toBe(200)
      })
    })

    describe("a photo of 11 MB", () => {
      test(
        "is served without the place it was taken",
        async () => {
          const { id, uploadURL } = await write(
            BASE,
            "POST",
            "media",
            { name: "photo.jpg", type: "image/jpeg", bytes: PHOTO.length },
            201,
          )
          const sent = await fetch(server.origin + uploadURL, {
            method: "PUT",
            headers: { host: BASE.host, origin: "https://" + BASE.host, "content-type": "image/jpeg" },
            body: PHOTO,
          })
          expect([sent.status, await sent.text()]).toEqual([204, ""])
          const file = await write(BASE, "POST", "media/" + id + "/complete", {}, 200)
          expect(file).toMatchObject({ type: "image/jpeg", bytes: CLEANED.length, width: 8, height: 4 })
          const served = await fetch(server.origin + file.url, { headers: { host: BASE.host } })
          const bytes = Buffer.from(await served.arrayBuffer())
          expect([served.status, bytes.length, bytes.equals(CLEANED)]).toEqual([200, CLEANED.length, true])
        },
        TIMEOUT,
      )
    })

    describe("a session copied to another site", () => {
      test("is signed out there with its cookie kept, and the owner's host still takes it", async () => {
        const copied = await send(A, S, { path: "/test/me", session: "owner" })
        expect(copied.status).toBe(204)
        expect(copied.text.toLowerCase()).not.toContain("set-cookie")
        expect((await send(A, A, { path: "/test/me", session: "owner" })).status).toBe(200)
      })

      test("reads a collection that not everyone reads as a visitor does, to the header", async () => {
        const read = async (session: "owner" | "none") => {
          const { status, text } = await send(A, S, { path: API + "plans", session })
          return [status, ...text.split("\n").filter((line) => !/^(?:date|x-request-id):/.test(line))]
        }
        const visitor = await read("none")
        expect([visitor[0], visitor.at(-1)]).toEqual([200, "[]"])
        expect(await read("owner")).toEqual(visitor)
      })
    })

    describe("the domains of a site", () => {
      const at = (site: Site, host: string): Site => ({ ...site, host })
      const body = async (host: Site, path: string) => jsonOf(await send(host, host, { path }))

      test("a cached answer holds the url and the indexable of its own site, also after its primary domain changed", async () => {
        const made = (url: string, indexable: boolean) => ({ url, name: "Sigma", indexable })
        const second = at(S, "only-s.test")
        const primary = (host: string) => write(S, "PATCH", "domains/" + host, { primary: true }, 200)
        await signIn(S.user, second.host)
        for (const round of [1, 2]) {
          expect([round, await body(at(S, "n.test"), "/test/site")]).toEqual([round, made("https://n.test", false)])
          expect([round, await body(M, "/test/site")]).toEqual([round, made("https://mu.test", true)])
          expect([round, await body(S, "/test/site")]).toEqual([round, made("https://s.test", true)])
        }
        try {
          await primary(second.host)
          expect(await body(S, "/test/site")).toEqual(made("https://only-s.test", true))
          await primary(S.host)
        } finally {
          // from the primary host, so the tests after this one find the site as it was also when it fails
          await call(second, admin("domains/" + S.host), { method: "PATCH", json: { primary: true } })
        }
        expect(await body(S, "/test/site")).toEqual(made("https://s.test", true))
      })

      test("another site may add a domain and gets a token of its own, while the domain stays with the site it is verified for", async () => {
        const added = await call(M, admin("domains"), { method: "POST", json: { host: "only-s.test" } })
        expect([added.status, jsonOf(added)]).toMatchObject([201, { host: "only-s.test", verified: false }])
        const checked = await call(M, admin("domains/only-s.test/check"), { method: "POST", json: {} })
        expect(checked.status).toBe(409)
        expect(jsonOf(checked).message).toContain("No TXT record")
        for (const { text } of [added, checked])
          for (const secret of secretsOf(S).filter((one) => one !== only(S))) expect(text).not.toContain(secret)
        expect((await send(S, at(S, "only-s.test"), { path: "/test/posts" })).text).toContain(S.mark)
        await write(M, "DELETE", "domains/only-s.test", {}, 200)
        expect((await send(S, at(S, "only-s.test"), { path: "/test/posts" })).text).toContain(S.mark)
      })

      test("a domain that moved serves its new site alone, from no cache of the old one and for no session of it", async () => {
        const before = at(S, "moved.test")
        const paths = ["/test/posts", "/test/cached", "/test/swr", "/test/inner-cached", "/hello.md", "/api/_cms/posts"]
        await signIn(S.user, before.host)
        for (const path of paths) expect((await send(S, before, { path })).text, path).toContain(S.mark)
        expect((await send(S, before, { path: "/test/me", session: "host" })).status).toBe(200)

        const moved = await write(M, "POST", "domains/moved.test/check", {}, 200)
        expect(moved).toMatchObject({ host: "moved.test", verified: true, primary: false })
        for (const path of paths) {
          const { text } = await send(S, before, { path })
          expect(text, path).toContain(M.mark)
          for (const secret of secretsOf(S)) expect(text, path).not.toContain(secret)
        }
        expect((await send(S, before, { path: "/test/me", session: "host" })).status).toBe(204)
        const { items } = await write(S, "GET", "domains", undefined, 200)
        const lost = (items as Array<{ host: string; verified: boolean; lostAt?: string }>).find(
          ({ host }) => host === "moved.test",
        )!
        expect([lost.verified, typeof lost.lostAt]).toEqual([false, "string"])
        expect((await send(S, S, { path: "/test/posts" })).text).toContain(S.mark)
      })
    })

    describe("signup", () => {
      const FRESH = "fresh.sites.test"
      const signUp = (user: string, slug: string) =>
        send(A, BASE, {
          path: admin("signup"),
          method: "POST",
          json: { name: "Fresh site", slug },
          session: "user",
          as: user,
        })
      const open = (host: string, link: string, referer: string | undefined = "https://" + BASE.host + "/") => {
        const { pathname, search } = new URL(link)
        const headers = { host, accept: "application/json", ...(referer ? { referer } : {}) }
        return fetch(server.origin + pathname + search, { headers, redirect: "manual" })
      }

      test("a user who is no member makes a site, its retry answers the same one, and no one else gets it", async () => {
        const made = await signUp("ada", "fresh")
        expect([made.status, jsonOf(made).tenant]).toEqual([201, "fresh"])
        const again = await signUp("ada", "fresh")
        expect([again.status, jsonOf(again).tenant]).toEqual([200, "fresh"])
        for (const [user, slug, status] of [
          ["sam", "fresh", 409],
          ["ada", "mu", 409],
          ["sam", "s", 409],
          ["ada", "a", 422],
        ] as const)
          expect([user, slug, (await signUp(user, slug)).status]).toEqual([user, slug, status])

        const posts = await (await open(FRESH, "https://x.test/test/posts")).text()
        expect(JSON.parse(posts)).toEqual(["Fresh site"])

        const links = [jsonOf(made).url as string, jsonOf(again).url as string]
        for (const link of links) expect(new URL(link).origin).toBe("https://" + FRESH)
        expect((await open(S.host, links[0]!)).status).toBe(400)
        expect((await open(FRESH, links[0]!)).status).toBe(400)
        const opened = await open(FRESH, links[1]!)
        expect(opened.status).toBe(303)
        expect((await open(FRESH, links[1]!)).status).toBe(400)

        const cookie = opened.headers
          .getSetCookie()
          .map((one) => one.split(";")[0])
          .join("; ")
        const dashboard = (host: string) =>
          fetch(server.origin + admin("dashboard"), { headers: { host, cookie }, redirect: "manual" })
        const own = await dashboard(FRESH)
        const text = await own.text()
        expect([own.status, SITES.flatMap(secretsOf).filter((secret) => text.includes(secret))]).toEqual([200, []])
        expect((await dashboard(S.host)).status).toBe(401)
      })

      test("a link is made from the session of the base host, and opens only from a page of it", async () => {
        const link = async (to: string) => {
          const json = { to }
          return send(A, BASE, { path: "/test/handoff", method: "POST", json, session: "user", as: "ada" })
        }
        for (const to of ["base", "gone"]) expect([to, (await link(to)).status]).toEqual([to, 404])
        expect((await send(A, BASE, { path: "/test/handoff", method: "POST", json: { to: "s" } })).status).toBe(401)
        for (const referer of ["", "https://s.test/", "https://a.test/admin"]) {
          const { url } = jsonOf(await link("s")) as { url: string }
          expect(new URL(url).origin).toBe("https://" + S.host)
          const refused = await open(S.host, url, referer)
          expect([referer, refused.status, refused.headers.getSetCookie()]).toEqual([referer, 403, []])
          expect(await refused.text()).toContain(FOREIGN_LINK)
          expect((await open(S.host, url)).status).toBe(400)
        }
        expect((await open(S.host, jsonOf(await link("s")).url)).status).toBe(303)
      })
    })

    describe("one user, two sites", () => {
      test("gus is an editor of A and an author of S: he edits an entry of another user on A and not on S", async () => {
        const as = (host: Site, method: string, path: string, json?: unknown) =>
          send(A, host, {
            path: admin(path),
            method,
            ...(json === undefined ? {} : { json }),
            session: "user",
            as: "gus",
          })
        for (const host of [A, S]) {
          const created = await as(host, "POST", "c/posts", {
            id: "by-gus",
            path: "/by-gus",
            data: { title: "By gus" },
          })
          expect([host.id, created.status]).toEqual([host.id, 201])
        }
        const edit = (host: Site) =>
          as(host, "PATCH", "c/posts/hello", { version: 2, data: { title: "Hello " + host.mark } })
        expect((await edit(A)).status).toBe(200)
        const refused = await edit(S)
        expect([refused.status, jsonOf(refused)]).toEqual([403, { message: "Forbidden" }])
        const outside = await as(BASE, "GET", "dashboard")
        expect([outside.status, jsonOf(outside)]).toEqual([403, { message: "You are not a member of this site." }])
      })

      test("gus opens A and S from the base host with one link each, whose second use is a 400, and nothing from a site", async () => {
        const as = (host: Site, method: string, path: string, json?: unknown, user = "gus") =>
          send(A, host, {
            path: admin(path),
            method,
            ...(json === undefined ? {} : { json }),
            session: "user",
            as: user,
          })
        const USED = "This sign-in link is used or expired. Open the site's admin again from your account."
        expect(jsonOf(await as(BASE, "GET", "sites"))).toEqual({
          items: [
            { id: "a", name: "Alpha", host: A.host, role: "editor" },
            { id: "s", name: "Sigma", host: S.host, role: "author" },
          ],
        })
        for (const [to, other] of [
          [A, S],
          [S, A],
        ] as const) {
          const link = new URL(jsonOf(await as(BASE, "POST", "sites/" + to.id + "/handoff", {})).url)
          expect(link.origin).toBe("https://" + to.host)
          const open = () =>
            fetch(server.origin + link.pathname + link.search, {
              headers: { host: to.host, accept: "application/json", referer: "https://" + BASE.host + "/" },
              redirect: "manual",
            })
          const opened = await open()
          expect([opened.status, opened.headers.get("location")]).toEqual([303, "/admin"])
          const cookie = opened.headers
            .getSetCookie()
            .map((one) => one.split(";")[0])
            .join("; ")
          const there = (path: string, init: RequestInit = {}) =>
            fetch(server.origin + path, {
              ...init,
              headers: { host: to.host, cookie, "content-type": "application/json" },
            })
          expect((await there(admin("dashboard"))).status).toBe(200)
          const hop = { method: "POST", body: "{}" }
          for (const answer of [await there(admin("sites")), await there(admin("sites/" + other.id + "/handoff"), hop)])
            expect([answer.status, await answer.json()]).toEqual([404, { message: "Not Found" }])
          const shell = await (await there("/admin")).text()
          expect(shell).toContain('"allSites":"https://' + BASE.host + '/admin/sites"')
          for (const secret of [other.host, other.mark]) expect(shell).not.toContain(secret)
          const again = await open()
          expect([again.status, (await again.text()).includes(USED)]).toEqual([400, true])
        }
        for (const [user, id] of [
          ["gus", "mu"],
          ["gus", "nowhere"],
          ["gus", "base"],
          ["bea", "base"],
          ["bea", "s"],
          ["pia", "s"],
        ] as const) {
          const refused = await as(BASE, "POST", "sites/" + id + "/handoff", {}, user)
          expect([user, refused.status, jsonOf(refused)]).toEqual([
            user,
            404,
            { message: 'no site "' + id + '" that you may open' },
          ])
        }
      })
    })

    describe("a link of the list of sites", () => {
      const asGus = (host: Site, path: string, json?: unknown) =>
        send(A, host, {
          path,
          ...(json === undefined ? {} : { method: "POST", json }),
          session: "user",
          as: "gus",
        })

      test("opens from the page of the list alone: without a Referer, or with a site's, it is a 403, spent, and the session there stays", async () => {
        const shell = await send(A, BASE, { path: "/admin/sites", session: "user", as: "gus", html: true })
        expect([shell.status, shell.text.includes('{"base":"/admin","sites":true}')]).toEqual([200, true])
        expect(shell.text.split('<meta name="referrer" content="strict-origin-when-cross-origin">')).toHaveLength(2)
        const open = (url: string, referer?: string) => {
          const { pathname, search } = new URL(url)
          const headers = {
            host: S.host,
            accept: "application/json",
            cookie: cookies.get("gus@" + S.host)!,
            ...(referer === undefined ? {} : { referer }),
          }
          return fetch(server.origin + pathname + search, { headers, redirect: "manual" })
        }
        const list = "https://" + BASE.host + "/admin/sites"
        const link = async () => jsonOf(await asGus(BASE, admin("sites/s/handoff"), {})).url as string
        for (const referer of [undefined, "https://a.test/admin/sites", "https://s.test/", "https://mu.test/"]) {
          const url = await link()
          const refused = await open(url, referer)
          expect([referer, refused.status, refused.headers.getSetCookie()]).toEqual([referer, 403, []])
          expect(((await refused.json()) as { message: string }).message).toBe(FOREIGN_LINK)
          expect((await open(url, list)).status).toBe(400)
        }
        expect((await asGus(S, "/test/me")).status).toBe(200)
        expect((await open(await link(), list)).status).toBe(303)
      })
    })

    describe("the platform role", () => {
      const asPia = (method: string, path: string, json?: unknown) =>
        send(A, BASE, {
          path: admin(path),
          method,
          ...(json === undefined ? {} : { json }),
          session: "user",
          as: "pia",
        })

      test("pia sees the sites made at run time and none of their content, and is no member of any", async () => {
        const listed = await asPia("GET", "platform")
        expect(listed.status).toBe(200)
        const ids = (jsonOf(listed).items as Array<{ id: string }>).map(({ id }) => id)
        expect(ids).toEqual(expect.arrayContaining(["mu", "n", "s", "z"]))
        expect(ids).not.toContain("a")
        expect(ids).not.toContain("base")
        for (const site of SITES)
          for (const secret of [
            site.mark,
            "events" + site.id,
            "claim-of-" + site.id,
            site.hash,
            hookHost(site),
            site.hook,
          ])
            expect(listed.text).not.toContain(secret)
        const shell = await send(A, BASE, { path: "/admin/platform", session: "user", as: "pia", html: true })
        expect([shell.status, shell.text.includes('{"base":"/admin","platform":true}')]).toEqual([200, true])
        expect((await asPia("GET", "dashboard")).status).toBe(403)
      })

      test("gus and the base site's admin get 403 from the page and the API, and write nothing", async () => {
        await announced()
        const before = await stored()
        for (const as of ["gus", "bea"]) {
          const asked = (path: string, more: Partial<Ask> = {}) => send(A, BASE, { path, session: "user", as, ...more })
          expect((await asked("/admin/platform", { html: true })).status).toBe(403)
          expect((await asked(admin("platform"))).status).toBe(403)
          const json = { status: "suspended" }
          expect((await asked(admin("platform/mu"), { method: "PATCH", json })).status).toBe(403)
        }
        expect(await stored()).toEqual(before)
      })

      test("pia suspends M, whose visitors get the 503 while S answers, and activates it again", async () => {
        const visit = async (site: Site) => (await send(site, site, { path: "/test/posts" })).status
        expect(await visit(M)).toBe(200)
        try {
          const suspended = await asPia("PATCH", "platform/mu", { status: "suspended" })
          expect([suspended.status, jsonOf(suspended)]).toMatchObject([200, { id: "mu", status: "suspended" }])
          expect([await visit(M), await visit(S)]).toEqual([503, 200])
        } finally {
          await asPia("PATCH", "platform/mu", { status: "active" })
        }
        expect(await visit(M)).toBe(200)
      })

      test("pia deletes M, whose visitors get the 404 while S answers, and restores it", async () => {
        const visit = async (site: Site) => (await send(site, site, { path: "/test/posts" })).status
        try {
          const deleted = await asPia("DELETE", "platform/mu", {})
          expect([deleted.status, jsonOf(deleted)]).toMatchObject([200, { id: "mu", status: "deleting" }])
          expect([await visit(M), await visit(S)]).toEqual([404, 200])
        } finally {
          await asPia("PATCH", "platform/mu", { status: "active" })
        }
        expect(await visit(M)).toBe(200)
      })
    })
  })
}
