import { serverIsland } from "@hamur/adapter-html"

export default function Home(): string {
  return `<article>
<h1>Server islands</h1>
${serverIsland("User", {}, { fallback: '<p id="user-fallback">Loading the user</p>' })}
<a id="to-greeting" href="/greeting">Greeting</a>
</article>`
}
