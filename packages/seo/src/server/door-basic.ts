import { defineServer } from "hamur/server"

export { llmsFullTxt, llmsTxt } from "./llms.ts"
export { robotsTxt } from "./robots.ts"
export { sitemapPart, sitemapXml } from "./sitemap.ts"

export default defineServer({})
