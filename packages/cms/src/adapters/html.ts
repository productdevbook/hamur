import { formHtml, formNode, type CmsFormProps } from "../form.ts"

export type { CmsFormProps }

/** A form of the site, which posts without a script; `""` for one the site does not have. */
export function CmsForm(props: CmsFormProps): string {
  const node = formNode(props)
  return node ? formHtml(node) : ""
}
