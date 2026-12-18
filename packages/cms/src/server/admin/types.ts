import type { Database } from "@hamur/db"
import type { HamurEvent } from "hamur/server"
import type { Writer } from "../publish.ts"

/** A collection the admin edits, and the JSON Schema its form is built from. */
export interface AdminCollection {
  name: string
  type: "page" | "data"
  schema: Record<string, unknown>
}

/** What the build tells the admin: where it is mounted, its prebuilt files and the collections it edits. */
export interface AdminConfig {
  /** `cms.admin.path`, an app path. */
  path: string
  /** `app.baseURL`, which every URL the admin writes starts with. */
  baseURL: string
  /** The URLs of the prebuilt entry and its styles; no `script` when `admin-dist/` was not built. */
  assets: { script?: string; styles: string[] }
  collections: AdminCollection[]
}

/** What the admin's answers read of the request and the app; the door gives the app's own. */
export interface AdminDeps {
  admin: AdminConfig
  db(): Database
  /** The id of the signed-in user, `undefined` without a session. */
  user(event: HamurEvent): Promise<string | undefined>
  tenant(event: HamurEvent): string
  /** `auth.redirect.login`, the app path of the app's sign-in page. */
  login: string
  /** How a committed write is announced; default `enqueue("cms:announce", …)`. */
  announce?: Writer["announce"]
}

export type AdminRole = "admin" | "editor" | "author" | "contributor"
