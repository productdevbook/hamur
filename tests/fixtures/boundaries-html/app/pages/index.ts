import { Link } from "@hamur/adapter-html"

export default function Home(): string {
  return `<main><h1>Home</h1>${Link({ to: "/dash/broken", children: "Dash broken" })}${Link({ to: "/dash/render-broken", children: "Dash render-broken" })}${Link({ to: "/shop/7", children: "Shop 7" })}</main>`
}
