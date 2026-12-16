import examples from "./examples/hamur.config.ts"

export default {
  framework: "react",
  use: [examples()],
  experimental: { islandLibraries: ["angular"] },
}
