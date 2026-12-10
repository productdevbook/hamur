import { Island } from "@hamur/adapter-react"
import { useState } from "react"
import VueBroken from "#app/islands/vue/Broken"
import SvelteBroken from "#app/islands/svelte/Broken"
import SolidBroken from "#app/islands/solid/Broken"
import AngularBroken from "#app/islands/angular/Broken"
import PreactBroken from "#app/islands/preact/Broken"
import HtmlBroken from "#app/islands/html/Broken"
import HtmlCounter from "#app/islands/html/Counter"

export default function Failing() {
  const [count, setCount] = useState(0)
  return (
    <main>
      <h1>Failing</h1>
      <button type="button" id="page-counter" onClick={() => setCount(count + 1)}>
        {`Page ${count}`}
      </button>
      <Island component={HtmlCounter} props={{ start: 6, label: "Html" }} />
      <Island component={VueBroken} props={{}} />
      <Island component={SvelteBroken} props={{}} />
      <Island component={SolidBroken} props={{}} />
      <Island component={AngularBroken} props={{}} />
      <Island component={PreactBroken} props={{}} />
      <Island component={HtmlBroken} props={{}} />
    </main>
  )
}
