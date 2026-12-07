import type { ReactNode } from "react"
import { useMarkdownPage } from "@hamur/adapter-react"

export default function DocsLayout({ children }: { children?: ReactNode }) {
  const page = useMarkdownPage()
  return (
    <div>
      <nav>
        <ul>
          {page?.toc.map((link) => (
            <li key={link.id}>
              <a href={`#${link.id}`}>{link.text}</a>
            </li>
          ))}
        </ul>
      </nav>
      {children}
    </div>
  )
}
