import type { StandardSchemaV1 } from "hamur/server"

interface Props {
  type: "tip" | "warning"
  title?: string
}

const json = {
  type: "object",
  properties: { type: { enum: ["tip", "warning"] }, title: { type: "string" } },
  required: ["type"],
}

/** What a schema library gives; its JSON Schema builds the form. */
export const propsSchema: StandardSchemaV1<unknown, Props> & { "~standard": { jsonSchema: object } } = {
  "~standard": {
    version: 1,
    vendor: "docs",
    validate: (value) => {
      const { type, title } = value as Record<keyof Props, unknown>
      if (type !== "tip" && type !== "warning")
        return { issues: [{ message: 'Expected "tip" or "warning"', path: ["type"] }] }
      if (title !== undefined && typeof title !== "string")
        return { issues: [{ message: "Expected a string", path: ["title"] }] }
      return { value: { type, ...(title === undefined ? {} : { title }) } }
    },
    jsonSchema: { input: () => json, output: () => json },
  },
}

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

/** `children` is HTML already; a prop is text someone typed. */
export default function Callout({ type, title = "", children = "" }: Record<string, unknown>): string {
  return `<aside class="callout-${escape(type)}"><strong>${escape(title)}</strong>${children}</aside>`
}
