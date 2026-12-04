/// <reference path="../env.d.ts" />
import { baseURL, lang, siteUrl, templates } from "#hamur/mail/config"
import { renderComponent, templates as components } from "#hamur/mail/templates"
import { defineHandler, useSiteConfig } from "hamur/server"
import { answerPreview } from "./preview.ts"
import { renderTemplate } from "./template.ts"

export const devtoolsMailRender = defineHandler({
  route: "/_hamur/devtools/api/mail/render",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => {
    const { pathname } = new URL(event.request.url)
    if (!pathname.endsWith("/_hamur/devtools/api/mail/render"))
      return new Response(JSON.stringify({ error: 'No devtools data route "mail/render"' }), {
        status: 404,
        headers: { "content-type": "application/json" },
      })
    return answerPreview(event.request, {
      templates,
      async render(name, props, request) {
        const { default: component } = await components[name]!()
        let origin = siteUrl ?? new URL(request.url).origin
        try {
          origin = useSiteConfig(event).url ?? origin
        } catch {}
        return renderTemplate(renderComponent!, component, props, { origin, baseURL, lang })
      },
    })
  },
})
