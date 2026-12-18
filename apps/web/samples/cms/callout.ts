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
      const { type } = value as Partial<Props>
      return type === "tip" || type === "warning"
        ? { value: value as Props }
        : { issues: [{ message: 'Expected "tip" or "warning"', path: ["type"] }] }
    },
    jsonSchema: { input: () => json, output: () => json },
  },
}

export default function Callout({ type, title = "", children = "" }: Props & { children?: string }): string {
  return `<aside class="callout-${type}"><strong>${title}</strong>${children}</aside>`
}
