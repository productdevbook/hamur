import { useHead } from "@hamur/adapter-html"
import { Card } from "@acme/base/app/components/card.ts"

export default function Dashboard(): string {
  useHead({ title: "Admin" })
  return `<main>
  <h1>Acme admin</h1>
  ${Card({ title: "Users", text: "3 accounts wait for review." })}
</main>`
}
