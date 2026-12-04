import type { ReactNode } from "react"

export default function Alert({ type, title, children }: { type: string; title?: ReactNode; children?: ReactNode }) {
  return (
    <div className="alert" data-type={type} role="note">
      <div className="alert-title">{title}</div>
      <div className="alert-body">{children}</div>
    </div>
  )
}
