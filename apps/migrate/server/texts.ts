import { defineHandler } from "hamur/server"
import { appTextPath, uiTextPath } from "../data/choices.ts"
import {
  FRAMEWORKS,
  PAGES,
  SERVER_URL,
  SITE_URL,
  TARGETS,
  UI_LIBRARIES,
  UI_URL,
  factsOf,
  fromOf,
  pagePath,
} from "../data/frameworks.ts"

const text = (body: string, type = "text/plain") =>
  new Response(body, { headers: { "content-type": `${type}; charset=utf-8` } })

export const getRobots = defineHandler({
  route: "/robots.txt",
  method: "GET",
  raw: true,
  handler: () => text(`User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`),
})

export const getSitemap = defineHandler({
  route: "/sitemap.xml",
  method: "GET",
  raw: true,
  handler: () =>
    text(
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["/", ...PAGES.map(pagePath), "/ui"].map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`).join("\n")}
</urlset>
`,
      "application/xml",
    ),
})

/** The site in brief for language models (llmstxt.org): each prompt with its address. */
export const getLlms = defineHandler({
  route: "/llms.txt",
  method: "GET",
  raw: true,
  handler: () =>
    text(
      [
        "# Hamur Migrate",
        "",
        "> Prompts that make a coding agent move an app to Hamur, a full-stack web framework for Bun, on a new branch. Read the prompt of the framework the app runs on, and follow it in the app's repository.",
        "",
        "A prompt takes choices in its query: `host` (bun, node, cloudflare, vercel, netlify or static), `parts=1` to move part by part, `screens` for the UI library where the framework allows several, and `nuxt-ui=1` for a Nuxt app on Nuxt UI.",
        "",
        "## Move an app",
        "",
        ...FRAMEWORKS.map(
          (framework) =>
            `- [${framework.last ? "Any other framework" : framework.name}](${SITE_URL}${appTextPath({ from: framework.id })}): ${factsOf(framework).replace(/\.$/, "")}`,
        ),
        "",
        "## Move components to Hamur UI",
        "",
        ...UI_LIBRARIES.flatMap((library) =>
          TARGETS.map(
            (target) =>
              `- [${library.name} to Hamur UI for ${target.name}](${SITE_URL}${uiTextPath({ library: library.id, to: target.id })})`,
          ),
        ),
        "",
        "## Optional",
        "",
        ...PAGES.map(
          (framework) =>
            `- [${fromOf(framework)}](${SITE_URL}${pagePath(framework)}): what becomes what, and what goes wrong most`,
        ),
        `- [Hamur](${SERVER_URL}): the framework and its docs`,
        `- [Hamur UI](${UI_URL}): the components`,
        "",
      ].join("\n"),
    ),
})
