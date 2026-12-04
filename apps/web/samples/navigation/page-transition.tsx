import type { PageMeta } from "hamur/app"

export const meta = {
  pageTransition: { name: "slide", mode: "out-in" },
  layoutTransition: false,
} satisfies PageMeta

export default function Report() {
  return (
    <article>
      <h1>Report</h1>
      <nav data-hamur-transition="none">Breadcrumb</nav>
    </article>
  )
}
