import { serverIsland } from "@hamur/adapter-html"

export default function K70ServerIsland(): string {
  return `<article>
<h1>K70 server island</h1>
${serverIsland("User", { id: 1 }, { fallback: '<p id="k70-user-fallback">K70 user loading</p>' })}
</article>`
}
