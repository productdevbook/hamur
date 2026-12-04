import type { ReactNode } from "react"
import { useHead } from "@hamur/adapter-react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  useHead({ htmlAttrs: { lang: "en" } })
  return (
    <div>
      <header>
        <strong>Todo</strong>
      </header>
      {children}
    </div>
  )
}
