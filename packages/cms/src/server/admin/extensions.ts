import { createError } from "hamur/server"
import type { FieldTypes } from "../json-schema.ts"
import type { CmsAction } from "./access.ts"
import type { AdminConfig, AdminExtension } from "./types.ts"

type Installed = Pick<AdminConfig, "extensions" | "themes">

/** The extensions that are on for a site: those `settings.extensions` lists, all while it has none. */
export function siteExtensions({ extensions }: Installed, settings: Record<string, unknown>): AdminExtension[] {
  const on = settings.extensions
  const list = extensions?.list ?? []
  return Array.isArray(on) ? list.filter(({ name }) => on.includes(name)) : list
}

/** The field types of every extension of the app, each with the `type` its fields have. */
export const fieldTypes = ({ extensions }: Installed): FieldTypes =>
  new Map(extensions?.list.flatMap(({ fields }) => fields.map(({ name, schema }) => [name, schema.type] as const)))

/** The extensions of a site as its admin shows them to a member who may do `can`; `undefined` when none is on. */
export function shownExtensions(
  admin: Installed,
  settings: Record<string, unknown>,
  can: readonly CmsAction[],
): { script: string; list: AdminExtension[] } | undefined {
  const script = admin.extensions?.script
  const list = siteExtensions(admin, settings)
  if (script === undefined || !list.length) return undefined
  const may = <T extends { can: CmsAction }>(items: T[]) => items.filter((item) => can.includes(item.can))
  return { script, list: list.map((one) => ({ ...one, pages: may(one.pages), panels: may(one.panels) })) }
}

const refused = (message: string) => createError({ status: 422, message })

/** A `theme` as a save sends it, or the 422; `""` for `null`, which chooses none. */
export function checkTheme({ themes = [] }: Installed, value: unknown): string {
  if (value === null) return ""
  if (!themes.includes(value as string))
    throw refused(
      `settings.theme must be ${themes.length ? `one of ${themes.map((theme) => JSON.stringify(theme)).join(", ")}` : "a theme of cms.themes, which lists none"} (got ${JSON.stringify(value)})`,
    )
  return value as string
}

/** An `extensions` as a save sends it, the names of those that are on, or the 422. */
export function checkExtensions({ extensions }: Installed, value: unknown): string[] {
  const names = (extensions?.list ?? []).map(({ name }) => name)
  const wrong = Array.isArray(value) ? value.find((name) => !names.includes(name)) : value
  if (!Array.isArray(value) || wrong !== undefined)
    throw refused(
      `settings.extensions must list extensions of the app${names.length ? `: ${names.join(", ")}` : ", which has none"} (got ${JSON.stringify(wrong) ?? "nothing"})`,
    )
  return names.filter((name) => value.includes(name))
}
