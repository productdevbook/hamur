import base from "./layers/base/hamur.config.ts"

export default {
  framework: "react",
  use: [base()],
  experimental: { islandLibraries: ["vue", "svelte", "solid", "angular", "preact", "html"] },
}
