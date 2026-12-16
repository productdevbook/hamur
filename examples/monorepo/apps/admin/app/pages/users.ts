import { useHead } from "@hamur/adapter-html"

export default function Users(): string {
  useHead({ title: "Users" })
  return `<main>
  <h1>Users</h1>
  <p>A page of the admin app only.</p>
</main>`
}
