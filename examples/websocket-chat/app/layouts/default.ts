import { Outlet, useHead } from "@hamur/adapter-html"

export default function DefaultLayout(): string {
  useHead({ htmlAttrs: { lang: "en" } })
  return Outlet()
}
