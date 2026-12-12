import { std } from "hamur/server"

const signUp = std.object({
  name: std.string({ min: 1, max: 64 }),
  email: std.string({ pattern: /^[^\s@]+@[^\s@]+$/ }),
  tags: std.optional(std.array(std.string(), { max: 3 })),
})

const result = await signUp["~standard"].validate({ name: "", tags: ["a", 1] })
// result.issues:
//   { message: "Must be at least 1 characters", path: ["name"] }
//   { message: "Required", path: ["email"] }
//   { message: "Expected a string", path: ["tags", 1] }
export const issues = result.issues

export const document = signUp["~standard"].jsonSchema.input({ target: "draft-2020-12" })
