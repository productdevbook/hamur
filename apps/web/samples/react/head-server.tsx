import { useServerSeoMeta } from "@hamur/adapter-react"

export default function Home() {
  useServerSeoMeta({ googleSiteVerification: "abc123", ogType: "website" })
  return <h1>Home</h1>
}
