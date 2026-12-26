import { createSignal } from "solid-js"
import { ServerIsland } from "@hamur/adapter-solid"

export default function GreetingPage() {
  const [who, setWho] = createSignal("Grace")
  return (
    <article>
      <h1>Greeting</h1>
      <button onClick={() => setWho("Ada")}>Change greeting</button>
      {who() === "Ada" && <p>Selected {who()}</p>}
      <ServerIsland
        name="Greeting"
        props={{ who: who() }}
        fallback={<p id="greeting-fallback">Loading the greeting</p>}
      />
      <a id="to-home" href="/">
        Home
      </a>
    </article>
  )
}
