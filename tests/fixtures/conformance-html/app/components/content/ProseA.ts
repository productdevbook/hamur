import { Link } from "@hamur/adapter-html"

export default function ProseA({ href = "#", children = "" }: { href?: string; children?: string }): string {
  return href.startsWith("/")
    ? Link({ to: href, children, "data-prose-a": "" } as Parameters<typeof Link>[0])
    : `<a href="${href.replaceAll('"', "&quot;")}" data-prose-a="">${children}</a>`
}
