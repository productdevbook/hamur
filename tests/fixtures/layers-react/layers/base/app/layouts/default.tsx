import type { ReactNode } from "react"

export default function BaseLayout({ children }: { children?: ReactNode }) {
  return <div className="base-layout">{children}</div>
}
