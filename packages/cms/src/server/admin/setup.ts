import type { Database } from "@hamur/db"
import { createError, rateLimit, useLogger, type HamurEvent } from "hamur/server"
import { BASE_TENANT, clearMemo, timingSafeEqual } from "hamur/server/internal"
import { createMenu, listMenus, menuItems } from "../menus.ts"
import { bindJson, statement } from "../publish.ts"
import { activateTenant } from "../tenants.ts"
import { countedBatch } from "../usage.ts"
import { allow } from "./access.ts"
import { bodyOf, entryChanges, openCollection } from "./api.ts"
import { readEntry } from "./entries.ts"
import { countMembers } from "./invites.ts"
import { isPlatform } from "./platform.ts"
import { urlOf } from "./shell.ts"
import { siteName, titledPages, welcomeBody } from "./signup.ts"
import type { AdminDeps, AdminRole } from "./types.ts"

/** The refusal of a user who is no admin of a site that has members. */
export const ADMINS_SET_UP = "This site has members already; only an admin of them may set it up."

const WRONG_CODE = "The setup code is wrong. The server writes it to its log when this page is opened."
const HAS_ENTRIES = "This site has entries already; set it up without the sample content"

/** The ids of the sample entries: the page at `/`, and the first entry of each other collection of pages. */
const [HOME, WELCOME] = ["index", "welcome"] as const
const WELCOME_TITLE = "Welcome"

/** The wizard as its page shows it to a user who may run it. */
export interface Setup {
  /** Set when the user's own setup was cut short, with the name it gave. */
  name?: string
  /** Whether it asks for the code the server logs. */
  code: boolean
  /** Whether it offers sample content: only a site without entries of its own. */
  sample: boolean
  /** Whether the site has no member yet, so `<admin.path>` itself sends to the wizard. */
  first: boolean
}

/**
 * What the wizard of the base site is for `user`: `undefined` once the site has its row of `cms_tenants`, and on every other site;
 * `"refused"` for one who is no admin of the members the site has. A row a setup left `provisioning` is open to the admin who made it alone.
 */
export async function setupFor(
  event: HamurEvent,
  deps: AdminDeps,
  user: string | undefined,
): Promise<Setup | "signed-out" | "refused" | undefined> {
  if (deps.tenant(event) !== BASE_TENANT) return undefined
  const db = deps.db()
  const row = await db.first<{
    name: string
    status: string
  }>`select name, status from cms_tenants where id = ${BASE_TENANT}`
  if (row && row.status !== "provisioning") return undefined
  if (user === undefined) return "signed-out"
  const member = await db.first<{
    role: AdminRole
  }>`select role from cms_memberships where tenant_id = ${BASE_TENANT} and user_id = ${user}`
  if (row) {
    const made =
      member?.role === "admin" &&
      (await db.first`select id from cms_audit where tenant_id = ${BASE_TENANT} and user_id = ${user} and action = 'setup'`)
    if (!made) return undefined
    const own =
      await db.first`select id from cms_entries where tenant_id = ${BASE_TENANT} and id not in (${HOME}, ${WELCOME}) limit 1`
    return { name: row.name, code: false, sample: !own, first: true }
  }
  const first = !(await db.first`select user_id from cms_memberships where tenant_id = ${BASE_TENANT} limit 1`)
  if (!first && member?.role !== "admin" && !(await isPlatform(deps, user)))
    // Another setup may have made its row and its member between the two reads.
    return (await db.first`select id from cms_tenants where id = ${BASE_TENANT}`) ? undefined : "refused"
  const entry = await db.first`select id from cms_entries where tenant_id = ${BASE_TENANT} limit 1`
  return { code: deps.setupCode !== undefined, sample: !entry, first }
}

const TELL_MS = 60_000
let told = -Infinity

/** Writes the setup code to the server's log, at most once a minute on an instance, as `fatal`, which every log level but `silent` shows. */
export async function tellCode(deps: AdminDeps): Promise<void> {
  const now = Date.now()
  if (!deps.setupCode || Math.abs(now - told) < TELL_MS) return
  told = now
  const code = await deps.setupCode()
  useLogger().child({ name: "cms" }).fatal(`cms: this site is not set up yet; its setup code is ${code}`)
}

/** One user's guesses of the code. */
const limit = rateLimit({ limit: 10, window: 3600, key: ({ input }) => `cms-setup:${String(input)}` })

async function checkCode(event: HamurEvent, deps: AdminDeps, user: string, code: unknown): Promise<void> {
  await limit({ event, input: user, context: {}, next: async () => undefined })
  if (typeof code !== "string" || !timingSafeEqual(code.trim(), await deps.setupCode!()))
    throw createError({ status: 403, message: WRONG_CODE })
}

/** The row of the base site, `provisioning`, with `user` as its admin, as one batch: the row's key lets one of two at once through. */
async function claim(db: Database, user: string, name: string): Promise<void> {
  const now = new Date()
  await countedBatch(db, { tenant: BASE_TENANT, metric: "users", count: countMembers(BASE_TENANT) }, [
    statement(
      (bind, dialect) =>
        `INSERT INTO cms_tenants (id, slug, name, status, settings, created_at) VALUES (${bind(BASE_TENANT)}, ${bind(BASE_TENANT)}, ${bind(name)}, 'provisioning', ${bindJson(bind, dialect, {})}, ${bind(now)})`,
    ),
    statement(
      (bind, dialect) =>
        `INSERT INTO cms_memberships (tenant_id, user_id, role, created_at) VALUES (${bind(BASE_TENANT)}, ${bind(user)}, 'admin', ${bind(now)}) ${dialect === "mysql" ? "ON DUPLICATE KEY UPDATE role = 'admin'" : "ON CONFLICT (tenant_id, user_id) DO UPDATE SET role = 'admin'"}`,
    ),
    statement(
      (bind) =>
        `INSERT INTO cms_audit (tenant_id, id, at, user_id, action) VALUES (${bind(BASE_TENANT)}, ${bind(crypto.randomUUID())}, ${bind(now)}, ${bind(user)}, 'setup')`,
    ),
  ])
}

/**
 * The sample content, through the changes the admin makes and the policies they ask: a page at `/` with the site's name, one entry in each
 * other collection of pages that takes a title alone, each published, and the menu `main`. What an earlier run wrote is kept.
 */
async function writeSample(event: HamurEvent, deps: AdminDeps, user: string, name: string): Promise<void> {
  const db = deps.db()
  const [first] = await titledPages(deps, name)
  const others = (await titledPages(deps, WELCOME_TITLE)).filter((collection) => collection !== first)
  const samples = [
    ...(first === undefined ? [] : [{ collection: first, id: HOME, path: "/", title: name }]),
    ...others.map((collection) => ({
      collection,
      id: WELCOME,
      path: `/${collection}/${WELCOME}`,
      title: WELCOME_TITLE,
    })),
  ]
  for (const { collection, id, path, title } of samples) {
    const open = await openCollection(event, deps, user, collection)
    const kept = await readEntry(db, BASE_TENANT, collection, id)
    const { version } =
      kept ?? (await entryChanges.create(open, { id, path, data: { title }, body: welcomeBody(name) }))
    if (!kept || (kept.status === "draft" && !kept.trashed)) await entryChanges.publish(open, id, { version })
  }
  if ((await listMenus(db, BASE_TENANT)).some((menu) => menu.name === "main")) return
  await allow(event, BASE_TENANT, "Cms::menus")
  const home = first === undefined ? { url: "/" } : { entry: `${first}/${HOME}` }
  const site = { db, tenant: BASE_TENANT, user, ...(deps.announce ? { announce: deps.announce } : {}) }
  await createMenu(site, "main", menuItems([{ label: "Home", ...home }]))
}

/**
 * `POST setup`: makes the row of the base site with `user` as its admin, then the sample content, then the site `active`. One that failed
 * after the row is run again by the same user, without the code. Anyone else finds nothing here, as everyone does once the site is set up.
 */
export async function setUp(event: HamurEvent, deps: AdminDeps, user: string): Promise<{ url: string }> {
  const { name: given, code, sample = false } = await bodyOf(event)
  const gone = () => createError({ status: 404, message: "Not Found" })
  const open = async () => {
    const setup = await setupFor(event, deps, user)
    if (setup === "refused") throw createError({ status: 403, message: ADMINS_SET_UP })
    if (setup === undefined || setup === "signed-out") throw gone()
    return setup
  }
  const setup = await open()
  const name = siteName(given)
  if (typeof sample !== "boolean")
    throw createError({ status: 400, message: `sample must be true or false (got ${JSON.stringify(sample)})` })
  if (sample && !setup.sample) throw createError({ status: 409, message: HAS_ENTRIES })
  if (setup.code) await checkCode(event, deps, user, code)
  const db = deps.db()
  if (setup.name === undefined)
    try {
      await claim(db, user, name)
    } catch (error) {
      if ((await open()).name === undefined) throw error
    }
  else if (setup.name !== name)
    await db.run`update cms_tenants set name = ${name} where id = ${BASE_TENANT} and status = 'provisioning'`
  clearMemo(event)
  if (sample) await writeSample(event, deps, user, name)
  await activateTenant(db, BASE_TENANT)
  return { url: urlOf(deps.admin.baseURL, deps.admin.path) }
}
