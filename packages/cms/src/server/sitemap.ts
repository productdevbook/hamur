import { defineSitemapSource } from "@hamur/seo/server"
import { outputs } from "./site-outputs.ts"

/** Every published page of the site's db collections, in parts, added to `@hamur/seo`'s sitemap. */
export default defineSitemapSource((event, page) => outputs.sitemap(event, page))
