/**
 * `/blog/:slug` (07 · Blog) in the docs shell: one post of `content/blog`. The loader renders the
 * Markdown and highlights its code where it runs (build time for the prerendered page), so the
 * page receives HTML and ships no Markdown reader and no highlighter.
 *
 * Top to bottom: the eyebrow (Blog · the first tag), the title, the description as the lede, the
 * strip of author, date and reading time; the article at a reading measure; the tags; All posts
 * and the older and newer post. The rail's On this page is the post's `##` and `###` headings.
 */
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { data as routeData, useLoaderData } from 'react-router'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { DocsLayout, useFrameworkParam, type RailLink } from '../components/DocsLayout'
import { PostTags } from '../components/PostTags'
import { blogHref, longDate, postImage, readingTime, type Post, type Share } from '../lib/blog'
import { loadPost } from '../lib/blog.server'
import { NAME } from '../lib/live'
import '../lib/blog.css'
import type { Route } from './+types/blog-post'

export async function loader({ params }: Route.LoaderArgs): Promise<Post & { share: Share }> {
  const post = await loadPost(params.slug)
  if (!post) throw routeData('No such post', { status: 404 })
  return {
    ...post,
    share: {
      title: post.title,
      text: post.description,
      image: postImage(post.slug),
      article: { published: post.date, author: post.author, tags: post.tags },
    },
  }
}

export const meta = ({ loaderData: post }: Route.MetaArgs) => [
  { title: `${post?.title ?? 'Blog'} · ${NAME}` },
  { name: 'description', content: post?.description ?? '' },
]

export default function BlogPost() {
  const post = useLoaderData<typeof loader>()
  const [fw, setFramework] = useFrameworkParam()
  const [copied, onProseClick] = useCopyCode()
  const links: RailLink[] = [
    { href: blogHref(fw.id), label: 'All posts', icon: 'list' },
    {
      href: `${GITHUB_URL}/blob/HEAD/apps/ui/content/blog/${post.slug}.md`,
      label: 'Edit this post',
      icon: 'edit',
    },
    { href: GITHUB_URL, label: 'Source on GitHub', icon: 'code' },
  ]
  return (
    <DocsLayout framework={fw} onFrameworkChange={setFramework} toc={post.toc} links={links}>
      <article className="bl-post">
        <header>
          <p className="u-row u-eyebrow">
            <a href={blogHref(fw.id)} className="bl-crumb">
              Blog
            </a>
            {post.tags[0] && (
              <>
                <span aria-hidden="true">·</span>
                <b>{post.tags[0]}</b>
              </>
            )}
          </p>
          <h1 className="u-h1 bl-title" data-size="big">
            {post.title}
          </h1>
          <p className="u-lead" data-wide="">
            {post.description}
          </p>
          <dl className="bl-meta">
            <div>
              <dt>Written by</dt>
              <dd>{post.author}</dd>
            </div>
            <div>
              <dt>Published</dt>
              <dd>
                <time dateTime={post.date}>{longDate(post.date)}</time>
              </dd>
            </div>
            <div>
              <dt>Length</dt>
              <dd>{readingTime(post.minutes)}</dd>
            </div>
          </dl>
        </header>

        {/* The click handler is only for the code blocks' Copy buttons, which are buttons. */}
        <div
          className="bl-prose"
          onClick={onProseClick}
          dangerouslySetInnerHTML={{ __html: post.html }}
        />
        <span role="status" className="sr">
          {copied ? 'Code copied' : ''}
        </span>

        <footer className="bl-end">
          <PostTags tags={post.tags} />
          <a href={blogHref(fw.id)} className="bl-back">
            <span aria-hidden="true">←</span> All posts
          </a>
        </footer>
      </article>

      {(post.older || post.newer) && (
        <nav aria-label="Posts" className="u-pager bl-pager">
          {post.older ? (
            <a href={blogHref(fw.id, post.older.slug)} rel="prev">
              <span>Older</span>
              {post.older.title}
            </a>
          ) : (
            <span />
          )}
          {post.newer && (
            <a href={blogHref(fw.id, post.newer.slug)} rel="next">
              <span>Newer</span>
              {post.newer.title}
            </a>
          )}
        </nav>
      )}
    </DocsLayout>
  )
}

/**
 * Copy for the code blocks, which arrive as HTML: one click handler on the article finds the
 * pressed block's button, copies its code and has the button say so for a moment.
 */
function useCopyCode() {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // The button's own text node ("Copy"), while it reads "Copied".
  const shown = useRef<ChildNode | null>(null)
  const reset = () => {
    clearTimeout(timer.current)
    if (shown.current) shown.current.nodeValue = 'Copy'
    shown.current = null
    setCopied(false)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  const onClick = (event: MouseEvent<HTMLElement>) => {
    const button = (event.target as Element).closest('button[data-bl-copy]')
    const code = button?.closest('figure')?.querySelector('pre')?.textContent
    const label = button?.firstChild
    if (!label || code == null) return
    void navigator.clipboard.writeText(code).then(
      () => {
        reset()
        label.nodeValue = 'Copied'
        shown.current = label
        setCopied(true)
        timer.current = setTimeout(reset, 1500)
      },
      () => {
        // Blocked by the browser: the code stays on the page to select.
      },
    )
  }
  return [copied, onClick] as const
}
