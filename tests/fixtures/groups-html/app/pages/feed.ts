import { Link, Outlet, useRoute } from "@hamur/adapter-html"

export default function Feed(): string {
  return `<section id="feed"><h1>Feed</h1><p>Feed path ${useRoute().path}</p>${Link({ to: "/photo/1", children: "Open photo 1" })}${Link({ to: "/photo/2", mask: "/photo/9", children: "Open photo 2 masked" })}${Outlet({ name: "modal" })}</section>`
}
