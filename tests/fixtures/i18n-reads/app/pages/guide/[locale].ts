import { param, read, useData, useRoute } from "@hamur/adapter-html"
import { getPost } from "#server"
import { LocaleLinks } from "../../links.ts"

export const meta = { layout: false }
export const reads = { post: read(getPost, { id: param("locale"), locale: "en" }) }

export default function Guide(): string {
  return `<main><h1>Guide ${useRoute().params.locale}</h1><p>${useData(reads).post.title}</p>${LocaleLinks()}</main>`
}
