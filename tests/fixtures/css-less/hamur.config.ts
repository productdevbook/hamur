import css from "@hamur/css"

export default {
  framework: "react",
  modules: [css],
  cssCompilers: {
    less: { loadPaths: ["styles-root"], additionalData: "@d: green;" },
    stylus: { loadPaths: ["styles-root"], additionalData: "d = green" },
  },
}
