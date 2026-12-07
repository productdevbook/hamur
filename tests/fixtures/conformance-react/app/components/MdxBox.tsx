import type { ReactNode } from "react"

export default function MdxBox({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div data-mdx-box={label}>
      <b>{label}</b>: {children}
    </div>
  )
}
