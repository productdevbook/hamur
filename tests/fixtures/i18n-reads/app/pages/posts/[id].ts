import { Link, Outlet, param, read, useData } from "@hamur/adapter-html"
import { getNotice, getPost } from "#server"
import { LocaleLinks } from "../../links.ts"

export const reads = {
  post: read(getPost, { id: param("id"), locale: param("locale") }),
  notice: read(getNotice),
}

export default function Post(): string {
  const { post, notice } = useData(reads)
  return `<main><h1>${post.title}</h1><p>Notice: ${notice.locale}</p>${LocaleLinks()} ${Link({ to: "/posts/two", children: "Two" })}<aside>${Outlet({ name: "side" })}</aside></main>`
}
