import { Link, useHead, useRoute } from "@hamur/adapter-react"
import { Wall } from "../../../ui/app/components/parts.tsx"
import { PAGES, fromOf, pagePath } from "../../data/frameworks.ts"
import { Section } from "../components/Sections.tsx"
import { Shell } from "../components/Shell.tsx"

export default function NotFound() {
  useHead({ title: "Not found" })
  const { path } = useRoute()
  return (
    <Shell>
      <Wall
        title="No key here"
        lead={
          <>
            Nothing lives at <code>{path}</code>. <Link to="/">Pick what your app runs on</Link>, or open its page.
          </>
        }
      />
      <Section>
        <ul className="mv-list">
          {PAGES.map((framework) => (
            <li key={framework.id}>
              <Link to={pagePath(framework)}>{fromOf(framework)}</Link>
            </li>
          ))}
        </ul>
      </Section>
    </Shell>
  )
}
