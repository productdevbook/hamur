import type { StandardSchemaV1 } from "hamur/server"

const json = {
  type: "object",
  properties: { form: { type: "string", title: "Form", description: "The name of a form of this site" } },
  required: ["form"],
}

/** The props an entry gives the block `CmsForm`: the name of the form, and never its `action` or its `fields`. */
export const propsSchema: StandardSchemaV1<unknown, { form: string }> & { "~standard": { jsonSchema: object } } = {
  "~standard": {
    version: 1,
    vendor: "hamur-cms",
    validate(value) {
      const { form, ...rest } = value as Record<string, unknown>
      const other = Object.keys(rest)[0]
      if (other !== undefined) return { issues: [{ message: "Unknown prop", path: [other] }] }
      return typeof form === "string" && form !== ""
        ? { value: { form } }
        : { issues: [{ message: "Expected the name of a form", path: ["form"] }] }
    },
    jsonSchema: { input: () => json, output: () => json },
  },
}
