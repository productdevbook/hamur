import type { ReactNode } from "react"
import { Wall } from "../../../ui/app/components/parts.tsx"
import type { Mapping } from "../../data/pages.ts"
import { Marked } from "./Marked.tsx"

/** The head of a page: its title on the wall, and the case with the prompt under it. */
export const Hero = (props: { crumb?: ReactNode; title: string; lead: ReactNode; children: ReactNode }) => (
  <div className="mv-hero">
    <Wall {...props} />
  </div>
)

export function Section({
  id,
  ground,
  className,
  title,
  lead,
  children,
}: {
  id?: string
  ground?: "soft" | "night"
  className?: string
  title?: string
  lead?: ReactNode
  children: ReactNode
}) {
  return (
    <section id={id} className={className ? `mv-section ${className}` : "mv-section"} data-ground={ground}>
      {title && <h2>{title}</h2>}
      {lead && <p className="mv-lead">{lead}</p>}
      {children}
    </section>
  )
}

export const Closing = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="u-wall mv-closing">
    <h2>{title}</h2>
    <p>{children}</p>
  </section>
)

/** What a name becomes, a pair of caps for each. */
export const NameMap = ({ rows }: { rows: Mapping[] }) => (
  <ul className="mv-map">
    {rows.map(({ from, to, note }) => (
      <li key={from}>
        <code className="u-cap" data-off="">
          {from}
        </code>
        <svg viewBox="0 0 34 20" role="img" aria-label="becomes">
          <path d="M1 10h28M21 2l9 8-9 8" fill="none" stroke="currentColor" strokeWidth="3" />
        </svg>
        <code className="u-cap" data-lit={to ? "" : undefined} data-none={to ? undefined : ""}>
          {to ?? "none"}
        </code>
        <p>{note && <Marked>{note}</Marked>}</p>
      </li>
    ))}
  </ul>
)
