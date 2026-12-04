import { useHead } from "@hamur/adapter-react"

export default function Landing() {
  useHead({ titleTemplate: (title) => (title ? `${title} | Shop` : "Shop") })
  return <h1>Welcome</h1>
}
