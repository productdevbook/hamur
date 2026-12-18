import { useSeoMeta } from "@hamur/adapter-html"

export default function About(): string {
  useSeoMeta({ title: "About", description: "About the site." })
  return "<main><h1>About</h1><p>We make things.</p></main>"
}
