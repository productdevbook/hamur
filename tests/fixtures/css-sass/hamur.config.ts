import css from "@hamur/css"

export default {
  framework: "react",
  modules: [css],
  cssCompilers: { sass: { loadPaths: ["styles-root"] } },
}
