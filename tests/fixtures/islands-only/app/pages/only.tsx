import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import HtmlOnly from "#app/islands/html/Only"
import HtmlShown from "#app/islands/html/Shown"
import SolidOnly from "#app/islands/solid/Only"
import SolidShown from "#app/islands/solid/Shown"
import SvelteOnly from "#app/islands/svelte/Only"
import SvelteShown from "#app/islands/svelte/Shown"
import VueOnly from "#app/islands/vue/Only"
import VueShown from "#app/islands/vue/Shown"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function OnlyPage() {
  return (
    <main>
      <h1>Only</h1>
      <Island component={VueOnly} props={{ start: 1 }} on="only" fallback={<p id="only-vue-fallback">Loading vue</p>} />
      <Island
        component={SvelteOnly}
        props={{ start: 2 }}
        on="only"
        fallback={<p id="only-svelte-fallback">Loading svelte</p>}
      />
      <Island
        component={SolidOnly}
        props={{ start: 3 }}
        on="only"
        fallback={<p id="only-solid-fallback">Loading solid</p>}
      />
      <Island
        component={HtmlOnly}
        props={{ start: 4 }}
        on="only"
        fallback={<p id="only-html-fallback">Loading html</p>}
      />
      <Island component={VueShown} props={{ start: 5 }} on="only" />
      <Island component={SvelteShown} props={{ start: 6 }} on="only" />
      <Island component={SolidShown} props={{ start: 7 }} on="only" />
      <Island component={HtmlShown} props={{ start: 8 }} on="only" />
    </main>
  )
}
