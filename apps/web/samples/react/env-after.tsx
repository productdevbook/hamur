import { useRuntimeConfig } from "@hamur/adapter-react"

export default function Banner() {
  return <p>{String(useRuntimeConfig().public.siteName)}</p>
}
