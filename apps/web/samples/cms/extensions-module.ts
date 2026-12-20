import { createResolver, defineModule } from "hamur/kit"

const { resolve } = createResolver(import.meta.url)

export default defineModule({
  meta: { name: "acme-shop" },
  hooks: { "cms:extensions": (files) => void files.push(resolve("./extensions/shop.ts")) },
})
