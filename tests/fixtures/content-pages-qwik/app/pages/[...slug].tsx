import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"
import { ContentRenderer, useContentPage } from "@hamur/content/qwik"
import type { TocLink } from "hamur/markdown"
import Alert from "#app/components/content/Alert.tsx"

const list = (links: TocLink[]) => (
  <ul>
    {links.map((link) => (
      <li key={link.id}>
        <a href={`#${link.id}`}>{link.text}</a>
        {link.children.length ? list(link.children) : null}
      </li>
    ))}
  </ul>
)

export default component$(() => {
  const page = useContentPage("docs")
  const entry = page.value
  return (
    <main>
      <nav>
        <Link to="/docs/intro">Intro page</Link> <Link to="/docs/guide/install">Install page</Link>
      </nav>
      {entry ? (
        <>
          <aside id="toc">{list(entry.toc)}</aside>
          <article id="content">
            <ContentRenderer value={entry} components={{ alert: Alert }} />
          </article>
        </>
      ) : null}
    </main>
  )
})
