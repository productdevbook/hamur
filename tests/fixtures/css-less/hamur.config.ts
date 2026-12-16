import css from "@hamur/css"

export default {
  framework: "react",
  use: [
    css({
      less: { loadPaths: ["styles-root"], additionalData: "@d: green;" },
      stylus: { loadPaths: ["styles-root"], additionalData: "d = green" },
    }),
  ],
}
