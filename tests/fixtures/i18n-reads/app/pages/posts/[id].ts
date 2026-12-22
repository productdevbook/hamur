import { useI18n } from "@hamur/i18n/html"
import { Link, Outlet, param, read, useData } from "@hamur/adapter-html"
import { getNotice, getPost } from "#server"
import { LocaleLinks } from "../../links.ts"

export const reads = {
  post: read(getPost, { id: param("id"), locale: param("locale") }),
  notice: read(getNotice),
}

export default function Post(): string {
  const { post, notice } = useData(reads)
  const two = useI18n().localePath({ name: "posts-id", params: { id: "two" } })
  return `<main><h1>${post.title}</h1><p>Notice: ${notice.locale}</p>${LocaleLinks()} ${Link({ to: two, locale: false, children: "Two" })}<aside>${Outlet({ name: "side" })}</aside></main>`
}
