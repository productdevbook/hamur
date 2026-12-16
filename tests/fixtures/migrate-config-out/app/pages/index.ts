import { useHead } from "@hamur/adapter-html"

export default function Home(): string {
  useHead({ title: "Migrated" })
  return "<h1>Migrated</h1>"
}
