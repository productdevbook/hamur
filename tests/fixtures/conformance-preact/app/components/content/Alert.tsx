import type { ComponentChildren } from "preact"

export default function Alert({
  type,
  title,
  children,
}: {
  type: string
  title?: ComponentChildren
  children?: ComponentChildren
}) {
  return (
    <div class="alert" data-type={type} role="note">
      <div class="alert-title">{title}</div>
      <div class="alert-body">{children}</div>
    </div>
  )
}
