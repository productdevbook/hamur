import { useBreadcrumbItems } from "@hamur/seo/html"

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Crumbs(): string {
  const items = useBreadcrumbItems({ overrides: [undefined, { label: "Guides" }] })
  const crumbs = items.map((item) =>
    item.to && !item.current
      ? `<li><a href="${escape(item.to)}">${escape(item.label)}</a></li>`
      : `<li aria-current="page">${escape(item.label)}</li>`,
  )
  return `<nav aria-label="Breadcrumb"><ol>${crumbs.join("")}</ol></nav>`
}
