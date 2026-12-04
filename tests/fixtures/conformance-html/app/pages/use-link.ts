import { useHead, useLink } from "@hamur/adapter-html"

function myLink(to: string, label: string): string {
  const attributes = Object.entries(useLink(to).attrs).map(
    ([name, value]) => ` ${name}="${value.replace(/"/g, "&quot;")}"`,
  )
  return `<p><a${attributes.join("")}>${label}</a></p>`
}

export default function UseLink(): string {
  useHead({ title: "Use link", titleTemplate: "%s · Conformance" })
  return `<main><h1>Use link</h1>${myLink("/use-link", "Self")}${myLink("/about", "Away")}</main>`
}
