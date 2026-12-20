import { formNode, type FormElement, type FormField, type FormNode } from "./form.ts"

/** A piece of a comment's text: a text, or one of the few elements a comment may have. */
export type CommentNode =
  string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]

/** A comment as every visitor reads it. */
export interface CmsComment {
  id: string
  /** The name of the account, or the one a guest wrote; `""` for a deleted comment. */
  name: string
  /** When it was sent, an ISO date. */
  at: string
  body: CommentNode[]
  /** Set for a comment that is gone and kept as the place of its replies. */
  deleted?: true
  /** The oldest first; a reply has none of its own. */
  replies?: CmsComment[]
}

/** The comments of an entry, as `useComments` gives them. */
export interface CmsCommentList {
  /** How many are shown on every page together, replies too. */
  count: number
  /** The newest first. */
  items: CmsComment[]
  /** The `cursor` of the older ones. */
  next?: string
  /** Left out where no comment can be sent. */
  form?: {
    /** Where the form posts to; one for a reply has `&parent=<id>` after it. */
    action: string
    fields: FormField[]
    /** The sign-in page, on a site that takes comments from accounts alone. */
    signIn?: string
  }
}

/** The props of `CmsComments`. */
export interface CmsCommentsProps {
  comments: CmsCommentList
}

const formOf = ({ action, fields }: NonNullable<CmsCommentList["form"]>, parent?: string): FormElement =>
  formNode({
    form: "comment",
    action: parent === undefined ? action : `${action}&parent=${encodeURIComponent(parent)}`,
    fields,
  })!

function commentNode(comment: CmsComment, form: CmsCommentList["form"]): FormElement {
  const { id, name, at, body, deleted, replies = [] } = comment
  return [
    "li",
    { id: `comment-${id}` },
    ...(deleted
      ? [["p", {}, ["em", {}, "This comment was deleted"]] as FormElement]
      : [["p", {}, ["strong", {}, name], " ", ["time", { datetime: at }, at.slice(0, 10)]] as FormElement, ...body]),
    ...(replies.length ? [["ol", {}, ...replies.map((reply) => commentNode(reply, undefined))] as FormElement] : []),
    ...(form && !deleted ? [["details", {}, ["summary", {}, "Reply"], formOf(form, id)] as FormElement] : []),
  ]
}

/** The section `CmsComments` draws, which posts without a script; `undefined` where there is no comment and none can be sent. */
export function commentsNode({ comments }: CmsCommentsProps): FormElement | undefined {
  const { count, items, next, form } = comments
  if (!items.length && !form) return undefined
  const more: FormNode[] = []
  if (items.length) more.push(["ol", {}, ...items.map((comment) => commentNode(comment, form))])
  if (next !== undefined)
    more.push(["p", {}, ["a", { href: `?comments=${encodeURIComponent(next)}#comments` }, "Older comments"]])
  if (form) {
    more.push(["h3", {}, "Leave a comment"])
    if (form.signIn !== undefined) more.push(["p", {}, ["a", { href: form.signIn }, "Sign in"], " to leave a comment."])
    more.push(formOf(form))
  }
  return [
    "section",
    { class: "cms-comments", id: "comments" },
    ["h2", {}, count === 1 ? "1 comment" : `${count || "No"} comments`],
    ...more,
  ]
}
