import rewrite from "./modules/rewrite.ts"

export default {
  framework: "html",
  preset: "static",
  use: [rewrite()],
}
