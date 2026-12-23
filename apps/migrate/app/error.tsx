import { Link, useHead } from "@hamur/adapter-react"
import { Wall } from "../../ui/app/components/parts.tsx"
import { Shell } from "./components/Shell.tsx"

export default function ErrorPage() {
  useHead({ title: "Something went wrong", meta: [{ name: "robots", content: "noindex" }] })
  return (
    <Shell>
      <Wall
        title="Something went wrong."
        lead={
          <>
            The page could not load. Reload it, or <Link to="/">start again</Link>.
          </>
        }
      />
    </Shell>
  )
}
