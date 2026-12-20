import { commentsNode, type CmsCommentsProps } from "../../comments.ts"
import { formHtml, formNode, type CmsFormProps } from "../../form.ts"

/** A form with every control. */
export const PROPS: CmsFormProps = {
  form: "contact",
  action: "/api/_cms/forms/contact",
  fields: [
    { name: "name", label: "Name <b>", control: "text", required: true, maxLength: 20 },
    { name: "message", label: "Message", control: "textarea", hint: "As long as you like" },
    { name: "seats", label: "Seats", control: "number", min: 1, step: 1 },
    { name: "day", label: "Day", control: "date" },
    { name: "kind", label: "Kind", control: "select", options: ["a", "b"] },
    { name: "topics", label: "Topics", control: "checkboxes", options: ["sales", "help"] },
    { name: "news", label: "News", control: "checkbox" },
  ],
}

/** What a library writes in its own way, in one: the comments, the case, the order and the form of attributes, and the end of a tag. */
export const canonical = (html: string): string =>
  html
    .replace(/<!--.*?-->/gs, "")
    .replace(/ _hk=(?:"[^"]*"|[^\s>]*)/g, "")
    .replace(/<([a-z]+)((?:\s+[^\s=>/"]+(?:="[^"]*")?)*)\s*\/?>/gi, (_, tag: string, attributes: string) => {
      const all = [...attributes.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)].map(([, name, value]) =>
        value ? `${name!.toLowerCase()}="${value.trim()}"` : name!.toLowerCase(),
      )
      return `<${[tag, ...all.sort()].join(" ")}>`
    })
    .replace(/(<textarea[^>]*>)\n/g, "$1")
    .replaceAll("&gt;", ">")

export const FORM = canonical(formHtml(formNode(PROPS)!))

/** Comments with an answer, a deleted one that keeps its answer, every part of a body and the form. */
export const COMMENTS_PROPS: CmsCommentsProps = {
  comments: {
    count: 3,
    items: [
      {
        id: "a",
        name: "Eve <b>",
        at: "2026-12-18T12:00:00.000Z",
        body: [
          ["p", {}, "One", ["br", {}], "two ", ["em", {}, "three"], " ", ["strong", {}, "four"]],
          ["p", {}, ["a", { href: "https://b.test/?a=1", rel: "nofollow ugc" }, "a link"]],
        ],
        replies: [{ id: "b", name: "Ada", at: "2026-12-18T13:00:00.000Z", body: [["p", {}, "Thanks"]] }],
      },
      {
        id: "c",
        name: "",
        at: "2026-12-18T11:00:00.000Z",
        body: [],
        deleted: true,
        replies: [{ id: "d", name: "Eve", at: "2026-12-18T14:00:00.000Z", body: [["p", {}, "Gone"]] }],
      },
    ],
    next: "20",
    form: {
      action: "/api/_cms/comments/posts?entry=hello",
      fields: [{ name: "text", label: "Comment", control: "textarea", required: true }],
      signIn: "/login",
    },
  },
}
export const NO_COMMENTS: CmsCommentsProps = { comments: { count: 0, items: [] } }
export const COMMENTS = canonical(formHtml(commentsNode(COMMENTS_PROPS)!))
