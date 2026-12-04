import { useBreadcrumbItems } from "@hamur/seo/html"

export default function Crumbs(): string {
  const items = useBreadcrumbItems({ overrides: [undefined, { label: "Guides" }] })
  const crumbs = items.map((item) =>
    item.to && !item.current
      ? `<li><a href="${item.to}">${item.label}</a></li>`
      : `<li aria-current="page">${item.label}</li>`,
  )
  return `<nav aria-label="Breadcrumb"><ol>${crumbs.join("")}</ol></nav>`
}
