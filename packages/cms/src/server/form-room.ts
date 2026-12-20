import type { Database } from "@hamur/db"
import { sha256Hex } from "hamur/server/internal"
import { bindAs, statement, type Bind } from "./publish.ts"
import { sharedOf } from "./shared.ts"

/** The messages one form and one site keep; a form or a site at either takes no more until some are deleted. */
export const FORM_MAX = 10_000
export const SITE_MAX = 50_000

export interface Room {
  count: number
  max: number
}

/** How full a form is, and its site. */
export interface FormRoom {
  form: Room
  site: Room
}

/** The mark, 0, 80 or 100 %, at which the owner was last told of a form and of its site. */
export interface Told {
  form: number
  site: number
}

/** How far below a mark a count falls before reaching it again is told again, in points of a hundred. */
const SLACK = 10

/** The mark a count stands at after the one told last: a higher one at once, a lower one only once it fell clearly below, so one message more or less tells nothing. */
export function nextMark({ count, max }: Room, told: number): number {
  const reached = [100, 80].find((percent) => count * 100 >= max * percent) ?? 0
  return reached > told || count * 100 < max * (told - SLACK) ? reached : told
}

/** The metric of `cms_usage` that keeps the mark of a form, or of the site; a form's name can be longer than a metric. */
export const markMetric = async (form?: string): Promise<string> =>
  form === undefined ? "forms" : `forms:${(await sha256Hex(form)).slice(0, 32)}`

/** Moves a mark of the site, or of its `form` while that is there; false when another request moved it first, which then tells the owner. */
export async function moveMark(
  db: Database,
  { tenant, form, metric }: { tenant: string; form?: string; metric: string },
  from: number,
  to: number,
): Promise<boolean> {
  const common = sharedOf(db)
  const isApart = form === undefined && common !== db
  if (from === 0) {
    if (isApart && !(await common.first`SELECT id FROM cms_tenants WHERE id = ${tenant}`)) return false
    const holder = (bind: Bind) =>
      isApart
        ? ""
        : form === undefined
          ? ` FROM cms_tenants WHERE id = ${bind(tenant)}`
          : ` FROM cms_collections WHERE tenant_id = ${bind(tenant)} AND name = ${bind(form)}`
    await db.run`${statement(
      (bind, dialect) =>
        `INSERT ${dialect === "mysql" ? "IGNORE " : ""}INTO cms_usage (tenant_id, metric, value) SELECT ${bindAs(bind, dialect, tenant, "text")}, ${bindAs(bind, dialect, metric, "text")}, 0${holder(bind)}${dialect === "mysql" ? "" : `${isApart ? " WHERE true" : ""} ON CONFLICT DO NOTHING`}`,
    )}`
  }
  const { changes } =
    await db.run`UPDATE cms_usage SET value = ${to} WHERE tenant_id = ${tenant} AND metric = ${metric} AND value = ${from}`
  return changes > 0
}
