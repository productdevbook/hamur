import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E6401: {
    title: "A seo.linkChecker option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `seo.linkChecker` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6402: {
    title: "A seo.sitemap option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6403: {
    title: "A seo.robots option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `seo.robots` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6404: {
    title: "A seo.llms option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `seo.llms` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6405: {
    title: "A seo.schemaOrg option has an invalid value",
    message: "seo.schemaOrg{field} must be {shape} (got {shown})",
    cause:
      "`seo.schemaOrg` is not a boolean or an object, or has an `identity` that is not an object with `@type` `Organization`, `Person` or `LocalBusiness` and a name.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6406: {
    title: "seo.schemaOrg.identity sets @id",
    message: "seo.schemaOrg.identity.@id is set by @hamur/seo; remove it",
    cause: "`seo.schemaOrg.identity` sets `@id`. The module sets it.",
    fix: "Remove `@id`.",
  },
  HAMUR_E6407: {
    title: "The link checker found errors under failOnError",
    message: "[seo] link checker found {errors} error{plural} (seo.linkChecker.failOnError)",
    cause: "The link checker found errors and `seo.linkChecker.failOnError` is on.",
    fix: "Fix the links the checker reports, or turn `failOnError` off.",
  },
  HAMUR_E6408: {
    title: "A seo.sitemap source is not the route of a GET handler",
    message: "seo.sitemap.sources[{index}] {source} is not the route of a GET handler",
    cause: "An entry of `seo.sitemap.sources` is not the route of a GET handler.",
    fix: "Fix the route, or write a handler for it.",
  },
  HAMUR_W6409: {
    title: "robots.txt is not at the origin's root",
    message:
      'app.baseURL is "{baseURL}": crawlers read robots.txt only at the origin\'s root, so {baseURL}robots.txt is not read',
    cause: "`app.baseURL` is not `/`. Crawlers read `robots.txt` at the root of the origin only.",
    fix: "Serve `robots.txt` at the origin's root, outside the app.",
  },
  HAMUR_W6410: {
    title: "The SEO link checker finds problems",
    message: "link checker: {summary}\n{report}",
    cause: "The link checker found problems in the links of the pages, and `failOnError` is off.",
    fix: "Fix the links the message lists.",
  },
  HAMUR_W6411: {
    title: "site.url is not set for the sitemap",
    message: "site.url is not set; {path} needs HAMUR_SITE_URL at run time",
    cause: "`site.url` is not set, so the sitemap needs `HAMUR_SITE_URL` at run time.",
    fix: "Set `site.url`, or `HAMUR_SITE_URL`.",
  },
  HAMUR_W6412: {
    title: "/llms.txt renders many pages per refresh",
    message: "/llms.txt renders {pages} pages per refresh; seo.llms.exclude narrows the list",
    cause: "`/llms.txt` renders many pages each time it refreshes.",
    fix: "Narrow the list with `seo.llms.exclude`.",
  },
  HAMUR_E6413: {
    title: "A seo.schemaOrg key is not an option",
    message: "seo.schemaOrg.{key} is not an option",
    cause: "`seo.schemaOrg` has a key other than `identity`.",
    fix: "Remove the key, or use `identity`.",
  },
  HAMUR_E6414: {
    title: "useSchemaOrg runs without @hamur/seo",
    message: "useSchemaOrg() needs seo() in use",
    cause: "`useSchemaOrg` is called in an app where `seo()` is not in `use`.",
    fix: "Add `seo()` to `use`.",
  },
  HAMUR_E6415: {
    title: "useSchemaOrg is called outside an app",
    message: "useSchemaOrg() must be called inside a Hamur app",
    cause: "`useSchemaOrg` is called where no app is running.",
    fix: "Call it in a page, a layout or a plugin.",
  },
  HAMUR_E6416: {
    title: "A shareLinks url is not absolute",
    message: "shareLinks: url must be absolute (got {shown})",
    cause: "The `url` given to `shareLinks` is not an `http:` or `https:` URL.",
    fix: "Pass an absolute URL.",
  },
  HAMUR_E6417: {
    title: "A shareLinks mastodon is not a host name",
    message: 'shareLinks: mastodon must be a host name such as "mastodon.social" (got {shown})',
    cause: "The `mastodon` given to `shareLinks` is not a host name.",
    fix: "Pass the host of your instance.",
  },
  HAMUR_E6418: {
    title: "A sitemap source did not answer an array of entries",
    message: "sitemap source {path} answered a value that is not an array of entries",
    cause: "A route in `seo.sitemap.sources` answered something that is not an array of sitemap entries.",
    fix: "Return an array of entries.",
  },
  HAMUR_E6419: {
    title: "A seo.linkChecker option has an invalid value (unknown option without a list)",
    message: "{subject} is not an option",
    cause: "A `seo.linkChecker` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6420: {
    title: "A seo.linkChecker option has an invalid value (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause: "A `seo.linkChecker` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6421: {
    title: "A seo.linkChecker option has an invalid value (seo.linkChecker.rules.… is not a link rule (have: …))",
    message: "seo.linkChecker.rules.{id} is not a link rule (have: {LINK_RULES})",
    cause: "A `seo.linkChecker` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6422: {
    title: "A seo.llms option has an invalid value (unknown option without a list)",
    message: "{subject} is not an option",
    cause: "A `seo.llms` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6423: {
    title: "A seo.llms option has an invalid value (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause: "A `seo.llms` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6424: {
    title: "A seo.llms option has an invalid value (seo.llms and content.llms both serve /llms.txt; set one)",
    message: "seo.llms and content.llms both serve /llms.txt; set one",
    cause: "A `seo.llms` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6425: {
    title: "A seo.robots option has an invalid value (unknown option without a list)",
    message: "{subject} is not an option",
    cause: "A `seo.robots` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6426: {
    title: "A seo.robots option has an invalid value (… cannot contain a line break)",
    message: "{path} cannot contain a line break",
    cause: "A `seo.robots` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6427: {
    title: "A seo.robots option has an invalid value (value breaks a rule)",
    message: "{subject} {value} must be {expected}",
    cause: "A `seo.robots` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6428: {
    title: "A seo.sitemap option has an invalid value (value breaks a rule)",
    message: "{subject} {value} must be {expected}",
    cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6429: {
    title: "A seo.sitemap option has an invalid value (unknown option without a list)",
    message: "{subject} is not an option",
    cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6430: {
    title: "A seo.sitemap option has an invalid value (seo.sitemap.sources[…] … is a route of the sitemap itself)",
    message: "seo.sitemap.sources[{index}] {source} is a route of the sitemap itself",
    cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6431: {
    title: "A seo.sitemap option has an invalid value (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6432: {
    title: "addSitemapSource takes a file path",
    message: "addSitemapSource takes an absolute .ts, .js or .mjs path (got {shown})",
    cause:
      "`addSitemapSource` was called with something other than the absolute path of a `.ts`, `.js` or `.mjs` file.",
    fix: 'Pass the absolute path of the file that default-exports `defineSitemapSource(…)`, for example `createResolver(import.meta.url).resolve("./sitemap.ts")`.',
  },
} as const satisfies Record<string, DiagnosticRow>
