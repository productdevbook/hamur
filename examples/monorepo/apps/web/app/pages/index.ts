import { useHead } from "@hamur/adapter-html"
import { Card } from "@acme/base/app/components/card.ts"

export default function Home(): string {
  useHead({ title: "Acme" })
  return `<main>
  <h1>Acme web</h1>
  ${Card({ title: "Shared", text: "This card comes from the base layer." })}
</main>`
}
