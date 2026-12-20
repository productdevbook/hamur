import type {
  CmsAdminContext,
  CmsElementLoader,
  CmsExtension,
  CmsFieldElement,
  CmsPageElement,
} from "../src/client/index.ts"
import type { AdminState } from "../src/server/admin/shell.ts"
import type { Input } from "./form.ts"
import type { JsonSchema } from "./schema.ts"

/** A field an extension renders. */
export interface ExtensionField {
  id: string
  label: string
  schema: JsonSchema
  value: unknown
  required: boolean
  /** The value as read-only JSON, for a field that failed. */
  json(value: unknown): HTMLElement
}

/** The extensions of the site in this page. Their script loads once something of them is shown. */
export interface Extensions {
  /** The `x-hamur-cms` values they render. */
  fields: ReadonlySet<string>
  /** Their field types, as the page of collections offers them. */
  kinds: ReadonlyArray<readonly [type: string, label: string, schema: JsonSchema]>
  pages: ReadonlyArray<{ path: string; title: string }>
  field(type: string, field: ExtensionField): Input
  page(path: string, open: CmsAdminContext["open"]): HTMLElement | undefined
  panels(open: CmsAdminContext["open"]): HTMLElement[]
}

type Loaded = { extensions: CmsExtension[] }

let names = 0

const copyOf = (value: unknown): unknown => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)))

/**
 * The elements of the extensions, each in a place of its own: one that cannot be loaded or throws is replaced by a message that names its
 * extension, and the rest of the admin goes on. It imports nothing of the admin, so its chunk is loaded by a site with extensions alone.
 */
export function createExtensions(
  doc: Document,
  state: Pick<AdminState, "base" | "timeZone"> & { extensions: NonNullable<AdminState["extensions"]> },
  load: (url: string) => Promise<Loaded> = (url) => import(url),
): Extensions {
  const view = doc.defaultView!
  const { script, list } = state.extensions
  let bundle: Promise<Loaded> | undefined
  let failed = 0
  /** A failed load is tried again by the next element, at another URL, since a browser may keep the failure of the first. */
  const loaded = () =>
    (bundle ??= load(failed ? `${script}?retry=${failed}` : script).catch((error: unknown) => {
      bundle = undefined
      failed++
      throw error
    }))

  const make = async <E extends HTMLElement>(
    name: string,
    loaderOf: (extension: CmsExtension) => CmsElementLoader<E> | undefined,
  ): Promise<E> => {
    const { extensions } = await loaded()
    const loader = loaderOf(extensions.find((one) => one.name === name)!)
    const Element = (await loader?.())?.default
    if (typeof Element !== "function") throw new Error("its module does not default-export the class of an element")
    try {
      view.customElements.define(`cms-extension-${++names}`, Element)
    } catch {
      // The class is defined already: by the extension, or for another place that shows it.
    }
    return new Element()
  }

  /** Puts `element` into `host`; what its `connectedCallback` throws reaches the window alone. */
  const place = (host: HTMLElement, element: HTMLElement): void => {
    const thrown: unknown[] = []
    const note = (event: ErrorEvent) => void thrown.push(event.error ?? new Error(event.message))
    view.addEventListener("error", note)
    try {
      host.replaceChildren(element)
    } finally {
      view.removeEventListener("error", note)
    }
    if (thrown.length) throw thrown[0]
  }

  const line = (text: string, type: string): HTMLElement => {
    const element = doc.createElement("p")
    element.className = type
    element.textContent = text
    return element
  }
  const failure = (what: string, name: string, error: unknown): HTMLElement => {
    view.console.error(error)
    const message = line(
      `The ${what} of the extension "${name}" failed: ${error instanceof Error ? error.message : String(error)}`,
      "cms-error",
    )
    message.setAttribute("role", "status")
    return message
  }

  const shown = (
    what: string,
    name: string,
    title: string,
    level: "h1" | "h2",
    loaderOf: (extension: CmsExtension) => CmsElementLoader<CmsPageElement> | undefined,
    open: CmsAdminContext["open"],
  ): HTMLElement => {
    const heading = doc.createElement(level)
    heading.textContent = title
    const host = doc.createElement("div")
    host.append(line("Loading", "cms-hint"))
    const section = doc.createElement("section")
    section.append(heading, host)
    void make(name, loaderOf)
      .then((element) => {
        element.admin = {
          base: state.base,
          get timeZone() {
            return state.timeZone
          },
          open,
        }
        place(host, element)
      })
      .catch((error: unknown) => host.replaceChildren(failure(`${what} "${title}"`, name, error)))
    return section
  }

  const fields = list.flatMap((extension) => extension.fields.map((field) => ({ ...field, extension: extension.name })))
  const pages = list.flatMap((extension) => extension.pages.map((page) => ({ ...page, extension: extension.name })))
  return {
    fields: new Set(fields.map(({ name }) => name)),
    kinds: fields.map(({ name, label, schema }) => [name, label, { ...schema, "x-hamur-cms": name }]),
    pages,
    field(type, { id, label, schema, value, required, json }) {
      const { extension } = fields.find(({ name }) => name === type)!
      const host = doc.createElement("div")
      host.id = id
      host.dataset.cmsExtension = extension
      host.setAttribute("role", "group")
      host.setAttribute("aria-label", label)
      host.append(line("Loading", "cms-hint"))
      let current = value
      let live: CmsFieldElement | undefined
      const fail = (error: unknown) => {
        live = undefined
        host.replaceChildren(failure(`field type "${type}"`, extension, error), json(current))
      }
      const read = () => {
        if (!live) return
        try {
          current = copyOf(live.value)
        } catch (error) {
          fail(error)
        }
      }
      host.addEventListener("input", read)
      host.addEventListener("change", read)
      void make<CmsFieldElement>(extension, (one) => one.fields?.[type]?.element)
        .then((element) => {
          element.field = { label, required, schema: copyOf(schema) as JsonSchema }
          element.value = copyOf(value)
          live = element
          place(host, element)
        })
        .catch(fail)
      return { element: host, value: () => current }
    },
    page(path, open) {
      const page = pages.find((one) => one.path === path)
      if (!page) return undefined
      const { title, extension } = page
      const loaderOf = (one: CmsExtension) => one.pages?.find((own) => own.path === path)?.element
      const section = shown("page", extension, title, "h1", loaderOf, open)
      section.className = "cms-page"
      return section
    },
    panels: (open) =>
      list.flatMap(({ name, panels }) =>
        panels.map(({ title }) =>
          shown("panel", name, title, "h2", (one) => one.panels?.find((own) => own.title === title)?.element, open),
        ),
      ),
  }
}
