/** What a page or a panel of an extension asks of the request's user; the policies of the CMS answer it. */
export type CmsExtensionRight =
  "Cms::read" | "Cms::media" | "Cms::menus" | "Cms::redirects" | "Cms::collections" | "Cms::users" | "Cms::settings"

/** What the admin gives a field's element, before it sets `value`. */
export interface CmsFieldInfo {
  /** The name a person reads: the schema's `title`, else the key. */
  label: string
  required: boolean
  /** The JSON Schema of the field, by which the server checks each save. */
  schema: Record<string, unknown>
}

/**
 * The element of a field type. The admin sets `field`, then `value`, a copy of what is stored (`undefined` for an empty field), and reads
 * `value` after each `input` or `change` event that bubbles out of the element; `undefined` leaves the key out of the entry.
 */
export interface CmsFieldElement<T = unknown> extends HTMLElement {
  value: T | undefined
  field?: CmsFieldInfo | undefined
}

/** What the admin gives the element of a page or a panel as its `admin`. */
export interface CmsAdminContext {
  /** The URL path of the admin, `app.baseURL` included. */
  readonly base: string
  /** The time zone of the site; `undefined` is UTC. */
  readonly timeZone: string | undefined
  /** Opens a page of the admin, such as `/media`, without a reload. */
  open(path: string): void
}

/** The element of a page or a panel. */
export interface CmsPageElement extends HTMLElement {
  admin?: CmsAdminContext | undefined
}

/** Loads a module that default-exports the class of an element; the admin calls it when the element is first shown. */
export type CmsElementLoader<E extends HTMLElement> = () => Promise<{ default: new () => E }>

/** A field type, which a schema names in `x-hamur-cms`. */
export interface CmsFieldType {
  /** Its name in the list of kinds on the page of collections. */
  label: string
  /** The JSON Schema a new field of this kind starts with, `{ type: "string" }` by default; a collection made in the admin takes no other `type`. */
  schema?: Record<string, unknown>
  element: CmsElementLoader<CmsFieldElement<any>>
}

/** A page of the admin at `<cms.admin.path>/<path>`. */
export interface CmsExtensionPage {
  /** One segment with a hyphen, such as `acme-stock`; one without is a page of the CMS. */
  path: string
  /** Its link in the navigation and its heading. */
  title: string
  /** Who may open it; `"Cms::read"`, every member, by default. */
  can?: CmsExtensionRight
  element: CmsElementLoader<CmsPageElement>
}

/** A section of the admin's settings page. */
export interface CmsExtensionPanel {
  title: string
  /** Who sees it; `"Cms::settings"` by default. */
  can?: CmsExtensionRight
  element: CmsElementLoader<CmsPageElement>
}

/** What a file of `cms.extensions` default-exports through `defineCmsExtension`. */
export interface CmsExtension {
  /** Lower-case letters, digits and `-`; a site turns the extension on and off by it. */
  name: string
  /** Field types by the `x-hamur-cms` value they render, which has a hyphen, such as `acme-color`; one without is the CMS's own. */
  fields?: Record<string, CmsFieldType>
  pages?: CmsExtensionPage[]
  panels?: CmsExtensionPanel[]
}

/** Adds field types, pages and settings panels to the admin. The build runs this file too, so each element is in a module of its own. */
export const defineCmsExtension = (extension: CmsExtension): CmsExtension => ({
  ...extension,
  [Symbol.for("hamur.cms.extension")]: true,
})
