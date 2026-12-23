import { useHead } from "@hamur/adapter-html"
import { link } from "../../lib/nav.ts"
import { object } from "../../lib/objects.ts"
import { useSocial } from "../../lib/social.ts"
import request from "../components/request.ts?script"

export const meta = { hydrate: "islands" }

export default function NotFound(): string {
  useHead({ title: "Page not found", script: [request] })
  useSocial(undefined, undefined)
  return `<div class="dh lost"><div class="wrap dhead"><div><h1>No file answers this&nbsp;URL.</h1><p class="dlead">The address may be old, or have a typing mistake.</p><div class="acts">${link("/docs", "All the docs", { class: "btn main" })}<button type="button" class="btn" data-search-open>Search</button></div></div><div class="gap" aria-hidden="true">${object("p-page")}<span><code>app/pages/</code><code data-missing-file>lost.tsx</code></span>${object("p-page")}</div></div></div>
<form class="line dline" data-request><div class="wrap"><b class="verb get">GET</b><label class="path filt big1"><span>/</span><input name="path" value="lost" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Path to request"></label><button class="go">Send request</button><b class="stat bad">404</b></div></form>
<main id="main" tabindex="-1" class="wrap lostm"><p>In your own app, <code>app/pages/_not-found.tsx</code> answers with status 404 when no page matches. ${link("/routing#show-a-page-for-a-missing-url", "Show a page for a missing URL")}</p></main>`
}
