import { defineServer } from "hamur/server"
import { agentMarkdown, varyAccept } from "./agent.ts"

export { llmsFullTxt, llmsTxt } from "./llms.ts"
export { robotsTxt } from "./robots.ts"
export { sitemapPart, sitemapXml } from "./sitemap.ts"

export default defineServer({ plugins: [varyAccept], middleware: [agentMarkdown] })
