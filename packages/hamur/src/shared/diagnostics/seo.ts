import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E6401: {
    title: "A seo.linkChecker option has an invalid value",
    cause: "A `seo.linkChecker` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6402: {
    title: "A seo.sitemap option has an invalid value",
    cause: "A `seo.sitemap` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6403: {
    title: "A seo.robots option has an invalid value",
    cause: "A `seo.robots` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6404: {
    title: "A seo.llms option has an invalid value",
    cause: "A `seo.llms` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6405: {
    title: "A seo.schemaOrg option has an invalid value",
    messages: [
      "seo.schemaOrg must be a boolean or an object (got <show>)",
      "seo.schemaOrg.<key> is not an option",
      "seo.schemaOrg.identity must be an object whose @type is Organization, Person or LocalBusiness (got <show>)",
    ],
    cause:
      "`seo.schemaOrg` is not a boolean or an object, has an unknown key, or has an `identity` that is not an object with `@type` `Organization`, `Person` or `LocalBusiness`.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6406: {
    title: "seo.schemaOrg.identity sets @id",
    messages: ["seo.schemaOrg.identity.@id is set by @hamur/seo; remove it"],
    cause: "`seo.schemaOrg.identity` sets `@id`. The module sets it.",
    fix: "Remove `@id`.",
  },
  HAMUR_E6407: {
    title: "The link checker found errors under failOnError",
    messages: ["[seo] link checker found <errors> error<errors> (seo.linkChecker.failOnError)"],
    cause: "The link checker found errors and `seo.linkChecker.failOnError` is on.",
    fix: "Fix the links the checker reports, or turn `failOnError` off.",
  },
  HAMUR_E6408: {
    title: "A seo.sitemap source is not the route of a GET handler",
    messages: ['seo.sitemap.sources[<index>] "<source>" is not the route of a GET handler'],
    cause: "An entry of `seo.sitemap.sources` is not the route of a GET handler.",
    fix: "Fix the route, or write a handler for it.",
  },
  HAMUR_W6409: {
    title: "robots.txt is not at the origin's root",
    messages: [
      'app.baseURL is "<baseURL>": crawlers read robots.txt only at the origin\'s root, so <baseURL>robots.txt is not read',
    ],
    cause: "`app.baseURL` is not `/`. Crawlers read `robots.txt` at the root of the origin only.",
    fix: "Serve `robots.txt` at the origin's root, outside the app.",
  },
  HAMUR_W6410: {
    title: "The SEO link checker finds problems",
    cause: "The link checker found problems in the links of the pages, and `failOnError` is off.",
    fix: "Fix the links the message lists.",
  },
  HAMUR_W6411: {
    title: "site.url is not set for the sitemap",
    messages: ["site.url is not set; <PATH> needs HAMUR_SITE_URL at run time"],
    cause: "`site.url` is not set, so the sitemap needs `HAMUR_SITE_URL` at run time.",
    fix: "Set `site.url`, or `HAMUR_SITE_URL`.",
  },
  HAMUR_W6412: {
    title: "/llms.txt renders many pages per refresh",
    messages: ["/llms.txt renders <pages> pages per refresh; seo.llms.exclude narrows the list"],
    cause: "`/llms.txt` renders many pages each time it refreshes.",
    fix: "Narrow the list with `seo.llms.exclude`.",
  },
} as const satisfies Record<string, DiagnosticRow>
