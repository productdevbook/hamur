import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import HtmlShown from "#app/islands/html/Shown"
import SolidShown from "#app/islands/solid/Shown"
import SvelteShown from "#app/islands/svelte/Shown"
import VueShown from "#app/islands/vue/Shown"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function VisiblePage() {
  return (
    <main>
      <h1>Visible</h1>
      <Island component={VueShown} props={{ start: 1 }} on="visible" />
      <Island component={SvelteShown} props={{ start: 2 }} on="visible" />
      <Island component={SolidShown} props={{ start: 3 }} on="visible" />
      <Island component={HtmlShown} props={{ start: 4 }} on="visible" />
    </main>
  )
}
