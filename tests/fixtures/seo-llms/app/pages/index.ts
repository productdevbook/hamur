import { useSeoMeta } from "@hamur/adapter-html"

export default function Home(): string {
  useSeoMeta({ title: "Home", description: "The home page." })
  return '<main><h1>Home</h1><p>Welcome to <a href="/about">the about page</a>.</p></main>'
}
