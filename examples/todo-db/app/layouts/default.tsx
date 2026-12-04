import type { ReactNode } from "react"
import { useHead } from "@hamur/adapter-react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  useHead({ htmlAttrs: { lang: "en" } })
  return (
    <div>
      <header>
        <strong>Todo DB</strong>
      </header>
      {children}
    </div>
  )
}
