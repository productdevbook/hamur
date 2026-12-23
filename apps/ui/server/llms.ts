/**
 * `/llms.txt` (llmstxt.org): the site in brief for language models, prerendered to a file at
 * build time. The project in one paragraph, then a link and a line for every component page, the
 * site's other pages and every blog post.
 */
import { defineHandler } from 'hamur/server'
import { BLOG_LEAD } from '../app/lib/blog'
import { loadPosts } from '../app/lib/blog-posts.server'
import { HANDBOOK } from '../app/lib/handbook'
import { INTEGRATION_PAGES } from '../app/lib/integration-pages'
import { NAME } from '../app/lib/live'
import { groups } from '../app/lib/pages'

const ORIGIN = 'https://hamur.dev'

export const llms = defineHandler({
  route: '/llms.txt',
  method: 'GET',
  raw: true,
  async handler() {
    const posts = await loadPosts()
    const text = [
      `# ${NAME}`,
      '',
      '> Unstyled, accessible components for React, Vue, Svelte, Solid and Angular. The behavior is ' +
        'written once outside any framework, and each framework gets a thin adapter that renders the ' +
        'parts.',
      '',
      '## Guides',
      '',
      `- [Docs home](${ORIGIN}/docs): the install command of each framework, and where to go from there`,
      ...HANDBOOK.map((page) => `- [${page.label}](${ORIGIN}/handbook/${page.slug}): ${page.text}`),
      '',
      '## Integrations',
      '',
      ...INTEGRATION_PAGES.map((page) => `- [${page.label}](${ORIGIN}${page.path}): ${page.text}`),
      '',
      ...groups.flatMap((group) => [
        `## ${group.name}`,
        '',
        ...group.pages.map(
          (page) =>
            `- [${page.label}](${ORIGIN}/docs/${page.id})${page.blurb ? `: ${page.blurb}` : ''}`,
        ),
        '',
      ]),
      '## Blog',
      '',
      `${BLOG_LEAD}`,
      '',
      ...posts.map((post) => `- [${post.title}](${ORIGIN}/blog/${post.slug}): ${post.description}`),
      '',
      '## Optional',
      '',
      `- [Components](${ORIGIN}/components): every component by group`,
      '- [hamur server](https://server.hamur.dev): the full-stack web framework for Bun, with its own docs',
      `- [Changelog](${ORIGIN}/changelog): what each version added and fixed`,
      `- [Benchmarks](${ORIGIN}/benchmarks): hamur server against other frameworks, measured every day`,
      `- [Apply for early access](${ORIGIN}/apply)`,
      `- [Privacy and terms](${ORIGIN}/privacy)`,
      `- [Brand](${ORIGIN}/brand): the logo, colors, type and images`,
      `- [MCP server](${ORIGIN}/mcp): the components' docs for coding agents, at ${ORIGIN}/api/mcp`,
      '',
    ].join('\n')
    return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  },
})
