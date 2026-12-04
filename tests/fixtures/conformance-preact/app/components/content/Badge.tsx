import type { ComponentChildren } from "preact"

export default function Badge({ color, children }: { color: string; children?: ComponentChildren }) {
  return (
    <span class="badge" data-color={color}>
      {children}
    </span>
  )
}
