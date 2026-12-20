/**
 * The first file of an archive and the format it says the archive has; an import refuses one above its own. A table, a column or a file that goes, or that means
 * something else, makes a new format; one that is added does not.
 */
export const ARCHIVE = { file: "export.json", format: 1 } as const

/** A table of the CMS whose rows are a site's by `tenant_id`, which its primary key starts with. */
export interface SiteTable {
  name: string
  /** The rest of the primary key; none for a table of one row a site. */
  key: readonly string[]
  json?: readonly string[]
  /** The columns whose value opens something or that the admin never shows, which no export holds. */
  secrets?: readonly string[]
  /** Its rows hold whole documents, up to 1.9 MB each. */
  large?: true
  /** Its rows say how another table came to what it holds, so no export has them. */
  unexported?: true
}

/** The columns that count, which some drivers give as text. */
export const COUNTS: ReadonlySet<string> = new Set([
  "version",
  "announced_version",
  "settings_version",
  "bytes",
  "reserved_bytes",
  "value",
])

/** The key of a row of a site, to go on after it or to delete up to it. */
export const keyOf = ({ key }: SiteTable, row: Record<string, unknown>): Array<string | number> =>
  key.map((column) => (COUNTS.has(column) ? Number(row[column]) : String(row[column])))

export const ENTRIES: SiteTable = {
  name: "cms_entries",
  key: ["collection", "id"],
  json: ["data", "body"],
  large: true,
}

export const MEDIA: SiteTable = { name: "cms_media", key: ["id"] }

/** Every table with a `tenant_id`: what an export reads and a purge deletes. A migration that adds one adds it here. */
export const SITE_TABLES: readonly SiteTable[] = [
  { name: "cms_domains", key: ["host"], secrets: ["verify_token"] },
  { name: "cms_memberships", key: ["user_id"] },
  { name: "cms_invites", key: ["token_hash"], secrets: ["token_hash"] },
  { name: "cms_collections", key: ["name"], json: ["schema"] },
  ENTRIES,
  { name: "cms_revisions", key: ["collection", "entry_id", "version"], json: ["entry"], large: true },
  {
    name: "cms_typing",
    key: ["collection", "entry_id", "version"],
    json: ["changes"],
    large: true,
    unexported: true,
  },
  { name: "cms_deletes", key: ["collection", "entry_id", "version"] },
  MEDIA,
  { name: "cms_media_uploads", key: ["id"] },
  { name: "cms_media_usage", key: ["media_id", "collection", "entry_id"] },
  { name: "cms_media_writes", key: [] },
  { name: "cms_menus", key: ["id"], json: ["items"] },
  { name: "cms_menu_writes", key: [] },
  { name: "cms_redirects", key: ["from_path"] },
  { name: "cms_redirect_sets", key: [] },
  { name: "cms_search_asks", key: ["collection"] },
  { name: "cms_retries", key: ["id"] },
  { name: "cms_audit", key: ["id"], json: ["detail"] },
  { name: "cms_usage", key: ["metric"] },
  { name: "cms_submissions", key: ["id"], json: ["data"] },
  { name: "cms_comments", key: ["id"], json: ["body"], secrets: ["sender"] },
  { name: "cms_comment_authors", key: ["user_id"] },
]
