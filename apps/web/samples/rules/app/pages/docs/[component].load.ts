import type { Entries, Load } from "hamur/app"

const components = ["dialog", "tabs"]
const frameworks = ["react", "vue"]

export const searchKeys = ["framework"]

export const entries = (() =>
  components.flatMap((component) => frameworks.map((framework) => ({ component, framework })))) satisfies Entries

export const load = (({ params, query }) => ({
  component: params.component as string,
  framework: (query.framework as string | undefined) ?? "react",
})) satisfies Load
