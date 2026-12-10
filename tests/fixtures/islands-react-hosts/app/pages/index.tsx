import { Island } from "@hamur/adapter-react"
import { useState } from "react"
import AngularCounter from "#app/islands/angular/Counter"
import HtmlCounter from "#app/islands/html/Counter"
import KitCounter from "#app/islands/solid/KitCounter"
import PreactCounter from "#app/islands/preact/Counter"
import SolidCounter from "#app/islands/solid/Counter"
import SvelteCounter from "#app/islands/svelte/Counter"
import VueCounter from "#app/islands/vue/Counter"

export default function Home() {
  const [start, setStart] = useState(1)
  return (
    <main>
      <h1>Hosts</h1>
      <button type="button" id="react-host" onClick={() => setStart(start + 10)}>
        {`React ${start}`}
      </button>
      <Island component={VueCounter} props={{ start, label: "Vue" }} />
      <Island component={SvelteCounter} props={{ start: 2, label: "Svelte" }} />
      <Island component={SolidCounter} props={{ start: 3, label: "Solid" }} />
      <Island component={AngularCounter} props={{ start: 4 }} />
      <Island component={PreactCounter} props={{ start: 5, label: "Preact" }} />
      <Island component={HtmlCounter} props={{ start: 6, label: "Html" }} />
      <Island component={KitCounter} props={{ start: 7 }} on="visible" />
    </main>
  )
}
