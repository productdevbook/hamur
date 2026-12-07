import type { ReactNode } from "react"
import { useMarkdownPage } from "@hamur/adapter-react"

type Link = { id: string; text: string; children: Link[] }

function Links({ links }: { links: Link[] }) {
  return (
    <ul>
      {links.map((link) => (
        <li key={link.id}>
          <a href={`#${link.id}`}>{link.text}</a>
          {link.children.length > 0 && <Links links={link.children} />}
        </li>
      ))}
    </ul>
  )
}

export default function DocsLayout({ children }: { children?: ReactNode }) {
  const page = useMarkdownPage()
  return (
    <div>
      <nav>{page && <Links links={page.toc} />}</nav>
      {children}
    </div>
  )
}
