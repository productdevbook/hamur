export interface WebAppManifestIcon {
  src: string
  sizes?: string
  type?: string
  purpose?: string
}

export interface WebAppManifestScreenshot {
  src: string
  sizes?: string
  type?: string
  label?: string
  platform?: string
  form_factor?: "narrow" | "wide"
}

export interface WebAppManifestShortcut {
  name: string
  url: string
  short_name?: string
  description?: string
  icons?: WebAppManifestIcon[]
}

/** The W3C web app manifest members `app.manifest` takes. */
export interface WebAppManifest {
  name?: string
  short_name?: string
  description?: string
  start_url?: string
  id?: string
  scope?: string
  display?: "fullscreen" | "standalone" | "minimal-ui" | "browser"
  display_override?: Array<
    "fullscreen" | "standalone" | "minimal-ui" | "browser" | "window-controls-overlay" | "tabbed"
  >
  orientation?:
    | "any"
    | "natural"
    | "landscape"
    | "landscape-primary"
    | "landscape-secondary"
    | "portrait"
    | "portrait-primary"
    | "portrait-secondary"
  theme_color?: string
  background_color?: string
  lang?: string
  dir?: "auto" | "ltr" | "rtl"
  categories?: string[]
  icons?: WebAppManifestIcon[]
  screenshots?: WebAppManifestScreenshot[]
  shortcuts?: WebAppManifestShortcut[]
}

export const MANIFEST_FILE = "manifest.webmanifest"
export const MANIFEST_TYPE = "application/manifest+json; charset=utf-8"

/** The object as JSON, `name`, `description` and `start_url` filled from the site and `app.baseURL` where it sets none. */
export function manifestBody(
  manifest: WebAppManifest,
  site: { name?: string | undefined; description?: string | undefined },
  baseURL: string,
): string {
  const defaults: WebAppManifest = { start_url: `${baseURL.replace(/\/+$/, "")}/` }
  if (site.name !== undefined) defaults.name = site.name
  if (site.description !== undefined) defaults.description = site.description
  return JSON.stringify({ ...defaults, ...manifest })
}

/** `app.head` with the manifest link, unless the head already links a manifest. */
export function headWithManifest(
  head: { link?: readonly unknown[] } | undefined,
  baseURL: string,
): { link: unknown[] } {
  const link = [...(head?.link ?? [])]
  if (!link.some((entry) => (entry as { rel?: unknown }).rel === "manifest"))
    link.push({ rel: "manifest", href: `${baseURL.replace(/\/+$/, "")}/${MANIFEST_FILE}` })
  return { ...head, link }
}
