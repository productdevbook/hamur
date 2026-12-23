import { param, read, searchParam, useData } from "@hamur/adapter-html"
import { CmsComments } from "@hamur/cms/html"
import { ContentRenderer, useContentPage } from "@hamur/content/html"
import { postComments } from "#server"

export const reads = {
  comments: read(postComments, { slug: param("...slug"), cursor: searchParam("comments") }),
}

export default function Post(): string {
  const post = useContentPage("posts")
  const { comments } = useData(reads)
  return `<main>${post ? ContentRenderer({ value: post }) : ""}${CmsComments({ comments })}</main>`
}
