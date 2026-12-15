import type { ReactNode } from "react"
import Badge from "./Badge.tsx"
import "./card.css"

export default function Card({ id, children }: { id: string; children?: ReactNode }) {
  return (
    <section id={id} className="card">
      <h2>Card</h2>
      <Badge />
      {children}
    </section>
  )
}
