import type { PageMeta } from "hamur/app"

export const meta = {
  scrollToTop: (to, from) => to.params.id !== from.params.id,
} satisfies PageMeta

export default function Product() {
  return (
    <div>
      <nav data-hamur-scroll-restore="sidebar" style={{ overflowY: "auto", height: 300 }}>
        Sidebar
      </nav>
      <a href="/product/2" data-hamur-scroll="false">
        Next product, same position
      </a>
    </div>
  )
}
