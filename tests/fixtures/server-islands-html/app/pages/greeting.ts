import { serverIsland } from "@hamur/adapter-html"

export default function GreetingPage(): string {
  return `<article>
<h1>Greeting</h1>
${serverIsland("Greeting", { who: "Grace" }, { fallback: '<p id="greeting-fallback">Loading the greeting</p>' })}
<a id="to-home" href="/">Home</a>
</article>`
}
