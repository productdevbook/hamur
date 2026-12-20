import { useData } from "@hamur/adapter-html"
import { CmsComments, type CmsCommentsProps } from "@hamur/cms/html"
import { ContentRenderer, useContentPage } from "@hamur/content/html"

export default function Post(): string {
  const post = useContentPage("posts")
  const { comments } = useData<CmsCommentsProps>()
  return `<main>${post ? ContentRenderer({ value: post }) : ""}${CmsComments({ comments })}</main>`
}
