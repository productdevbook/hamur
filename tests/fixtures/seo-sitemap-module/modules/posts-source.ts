import { defineSitemapSource } from "@hamur/seo/server"
import { cacheTag, useSiteConfig } from "hamur/server"
import { state } from "../server/state.ts"

export default defineSitemapSource(async (event) => {
  await cacheTag(event, "posts")
  state.runs.push(useSiteConfig(event).tenant)
  return [{ loc: `/${useSiteConfig(event).tenant}/posts/${state.version}` }]
})
