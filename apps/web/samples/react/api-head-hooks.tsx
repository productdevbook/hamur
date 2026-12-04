import { useHead, useSeoMeta } from "@hamur/adapter-react"

export default function Pricing() {
  useHead({ title: "Pricing", htmlAttrs: { lang: "en" } })
  useSeoMeta({ description: "Plans and prices", ogImage: "/og.png" })
  return <h1>Pricing</h1>
}
