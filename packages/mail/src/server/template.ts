import { createAppContext, createHead, createState, type AdapterServerEntry, type ResolvedRoute } from "hamur/adapter"
import { mailHtml, type MailSite } from "../html.ts"

export interface TemplateSite extends MailSite {
  /** The document's language: `i18n.defaultLocale`, else `en`. */
  lang: string
}

/** `component` rendered by the adapter as a root of its own, outside any request, in the mail's document. */
export async function renderTemplate(
  renderComponent: NonNullable<AdapterServerEntry["renderComponent"]>,
  component: unknown,
  props: Record<string, unknown>,
  site: TemplateSite,
): Promise<string> {
  const { baseURL } = site
  const route = {
    name: "mail",
    path: "/",
    fullPath: "/",
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
  } as ResolvedRoute
  const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead({ baseURL }) })
  const { html } = await renderComponent(component, props, {
    app,
    url: new URL(baseURL, site.origin),
    route,
    baseURL,
    idPrefix: "mail",
  })
  return `<!doctype html><html lang="${site.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body>${mailHtml(html, site)}</body></html>`
}
