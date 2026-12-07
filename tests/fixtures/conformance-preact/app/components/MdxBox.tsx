import type { ComponentChildren } from "preact"

export default function MdxBox({ label, children }: { label: string; children?: ComponentChildren }) {
  return (
    <div data-mdx-box={label}>
      <b>{label}</b>: {children}
    </div>
  )
}
