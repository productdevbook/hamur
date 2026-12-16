import assets from "./modules/assets.ts"

export default {
  framework: "html",
  preset: "static",
  use: [assets()],
}
