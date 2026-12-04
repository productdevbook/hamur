import { Link, useHead } from "@hamur/adapter-html"

export default function Page(): string {
  useHead({ title: "Home", titleTemplate: "%s · Conformance" })
  return `<main><h1>Home</h1>${Link({ to: "/", children: "Home" })}${Link({ to: "/about", children: "About" })}${Link({ to: "/?view=a", children: "View a" })}${Link({ to: "/?view=b", children: "View b" })}${Link({ to: "/client-error", children: "Client error" })}</main>`
}
