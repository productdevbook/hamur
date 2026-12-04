import { defineHandler, type StandardSchemaV1 } from "hamur/server"

const upload: StandardSchemaV1<{ name: string }> = {
  "~standard": { version: 1, vendor: "fixture", validate: (value) => ({ value: value as { name: string } }) },
}

export const postApiUpload = defineHandler({
  route: "/api/upload",
  method: "POST",
  raw: true,
  input: upload,
  handler({ name }) {
    return { name }
  },
})
