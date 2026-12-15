import { useHead } from "@hamur/adapter-html"
import toggle from "../components/toggle.ts?script"

export default function Home(): string {
  useHead({ script: [toggle] })
  return `<h1>Page script</h1><button type="button" data-toggle>Theme</button>`
}
