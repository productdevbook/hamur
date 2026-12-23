import { defineHandler, std } from "hamur/server"

const components = ["dialog", "tabs"]
const frameworks = ["react", "vue"]

export const listComponentPages = defineHandler({
  method: "GET",
  handler: () => components.flatMap((component) => frameworks.map((framework) => ({ component, framework }))),
})

export const getComponentPage = defineHandler({
  method: "GET",
  input: std.object({ component: std.string(), framework: std.optional(std.string()) }),
  handler: ({ component, framework = "react" }) => ({ component, framework }),
})
