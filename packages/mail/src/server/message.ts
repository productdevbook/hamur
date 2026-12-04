/// <reference path="../env.d.ts" />
import { baseURL, from, lang, replyTo, templates } from "#hamur/mail/config"
import { renderComponent, templates as components } from "#hamur/mail/templates"
import { useEvent, type HamurEvent } from "hamur/server"
import { siteOrigin, transmitDeps } from "./runtime.ts"
import type { SendMailDeps } from "./send.ts"
import { renderTemplate } from "./template.ts"

function currentEvent(): HamurEvent | undefined {
  try {
    return useEvent()
  } catch {
    return undefined
  }
}

/** What checking, rendering and sending a message takes in this app; `site` replaces the site URL of the request it is called in. */
export const messageDeps = (site?: string): Omit<SendMailDeps, "queue" | "enqueue"> => ({
  ...transmitDeps,
  from,
  ...(replyTo ? { replyTo } : {}),
  templates,
  async render(name, props, event) {
    const { default: component } = await components[name]!()
    return renderTemplate(renderComponent!, component, props, {
      origin: site ?? siteOrigin(event) ?? "http://localhost",
      baseURL,
      lang,
    })
  },
  event: currentEvent,
  host: (event) => {
    const origin = site ?? siteOrigin(event)
    return origin ? new URL(origin).hostname : "localhost"
  },
})
