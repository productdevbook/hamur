import { Link } from "@hamur/adapter-html"

export default function K61Nav(): string {
  return `<main><h1>K61 nav</h1><p>${Link({ to: "/dash/broken", children: "K61 broken" })}</p><p>${Link({ to: "/dash/render-broken", children: "K61 render broken" })}</p><p>${Link({ to: "/dash/redirects", children: "K61 redirects" })}</p><p>${Link({ to: "/dash/fatal", children: "K61 fatal" })}</p><p>${Link({ to: "/shop/7", children: "K61 shop" })}</p><p>${Link({ to: "/slow", children: "K61 slow" })}</p></main>`
}
