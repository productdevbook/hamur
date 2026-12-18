import { defineSitemapSource } from "@hamur/seo/server"
import { outputs } from "./site-outputs.ts"

/** Every published page of the site's db collections, added to `@hamur/seo`'s sitemap. */
export default defineSitemapSource((event) => outputs.sitemap(event))
