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
