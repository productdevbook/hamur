/**
 * `/llms.txt` (llmstxt.org): the site in brief for language models, prerendered to a file at
 * build time. The project in one paragraph, then a link and a line for every component page, the
 * site's other pages and every blog post.
 */
import { BLOG_LEAD } from '../lib/blog'
import { loadPosts } from '../lib/blog.server'
import { NAME } from '../lib/live'
import { groups } from '../lib/pages'

const ORIGIN = 'https://hamur.dev'

export async function loader() {
  const posts = await loadPosts()
  const text = [
    `# ${NAME}`,
    '',
    '> Unstyled, accessible components for React, Vue, Svelte, Solid and Angular. The behavior is ' +
      'written once outside any framework, and each framework gets a thin adapter that renders the ' +
      'parts. Early preview, still research.',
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
    `- [Apply for early access](${ORIGIN}/apply)`,
    `- [Privacy and terms](${ORIGIN}/privacy)`,
    `- [Brand](${ORIGIN}/brand): the logo, colors, type and images`,
    '',
  ].join('\n')
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
