import { ServerIsland } from "@hamur/adapter-solid"

export default function GreetingPage() {
  return (
    <article>
      <h1>Greeting</h1>
      <ServerIsland
        name="Greeting"
        props={{ who: "Grace" }}
        fallback={<p id="greeting-fallback">Loading the greeting</p>}
      />
      <a id="to-home" href="/">
        Home
      </a>
    </article>
  )
}
