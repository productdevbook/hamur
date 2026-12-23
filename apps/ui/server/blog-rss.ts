/**
 * `/blog/rss.xml`: the blog as an RSS 2.0 feed, newest first. Each item is a post's title,
 * address, date and description.
 */
import { defineHandler } from 'hamur/server'
import { esc } from '../../ui-showcase/src/shared'
import { BLOG_LEAD } from '../app/lib/blog'
import { loadPosts } from '../app/lib/blog-posts.server'
import { NAME } from '../app/lib/live'

const ORIGIN = 'https://hamur.dev'

const rfc822 = (iso: string) => new Date(`${iso}T00:00:00Z`).toUTCString()

async function feed() {
  const posts = await loadPosts()
  const items = posts.map((post) => {
    const url = `${ORIGIN}/blog/${post.slug}`
    return [
      '    <item>',
      `      <title>${esc(post.title)}</title>`,
      `      <link>${url}</link>`,
      `      <guid isPermaLink="true">${url}</guid>`,
      `      <pubDate>${rfc822(post.date)}</pubDate>`,
      `      <dc:creator>${esc(post.author)}</dc:creator>`,
      ...post.tags.map((tag) => `      <category>${esc(tag)}</category>`),
      `      <description>${esc(post.description)}</description>`,
      '    </item>',
    ].join('\n')
  })
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    `    <title>${esc(NAME)} blog</title>`,
    `    <link>${ORIGIN}/blog</link>`,
    `    <atom:link href="${ORIGIN}/blog/rss.xml" rel="self" type="application/rss+xml"/>`,
    `    <description>${esc(BLOG_LEAD)}</description>`,
    '    <language>en</language>',
    ...(posts[0] ? [`    <lastBuildDate>${rfc822(posts[0].date)}</lastBuildDate>`] : []),
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n')
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })
}

export const blogRss = defineHandler({
  route: '/blog/rss.xml',
  method: 'GET',
  raw: true,
  handler: () => feed(),
})
