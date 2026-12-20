import { commentsNode, type CmsCommentsProps } from "../comments.ts"
import { formHtml, formNode, type CmsFormProps } from "../form.ts"

export type { CmsCommentsProps, CmsFormProps }

/** A form of the site, which posts without a script; `""` for one the site does not have. */
export function CmsForm(props: CmsFormProps): string {
  const node = formNode(props)
  return node ? formHtml(node) : ""
}

/** The comments of an entry and the form that leaves one, which posts without a script, from what `useComments` gave; `""` where there are none and none can be sent. */
export function CmsComments(props: CmsCommentsProps): string {
  const node = commentsNode(props)
  return node ? formHtml(node) : ""
}
