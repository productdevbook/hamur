import { useHead } from "@hamur/adapter-html"
import { areaLinks } from "../../lib/nav.ts"
import { frame } from "../../lib/page.ts"
import { bigField } from "../../lib/parts.ts"
import { useSocial } from "../../lib/social.ts"
import lost from "../components/lost.ts?script"

export const meta = { hydrate: "islands" }

export default function NotFound(): string {
  useHead({ title: "Page not found", script: [lost] })
  useSocial(undefined, undefined)
  return frame(
    `<section class="u-wall sv-top-wall sv-lost"><h1>This page is not here</h1><p class="u-lead">No page has this address. Type what you were looking for.</p><form class="sv-nf" data-lost>${bigField("Search the pages of the docs", "Search the docs", { "data-lost-field": true })}<ul class="sv-nf-list" data-lost-list></ul></form><ul class="sv-lost-links">${areaLinks(
      "/404",
    )
      .map((link) => `<li>${link}</li>`)
      .join("")}</ul></section>`,
  )
}
