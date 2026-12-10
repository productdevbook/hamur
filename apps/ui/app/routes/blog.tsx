/**
 * `/blog` (07 · Blog) in the docs shell: every post of `content/blog`, the newest first, as a
 * ledger by year. A row is the date and reading time in Paper Mono, then the title, the
 * description and the tags; the whole row opens the post. The newest post's title is set larger.
 * The rail lists the years once there is more than one.
 */
import { useLoaderData } from 'react-router'
import { DocsLayout, useFrameworkParam, type TocItem } from '../components/DocsLayout'
import { PostTags } from '../components/PostTags'
import {
  BLOG_LEAD,
  blogHref,
  readingTime,
  shortDate,
  yearOf,
  type PostMeta,
  type Share,
} from '../lib/blog'
import { loadPosts } from '../lib/blog.server'
import { NAME } from '../lib/live'
import '../lib/blog.css'

export async function loader(): Promise<{ posts: PostMeta[]; share: Share }> {
  return { posts: await loadPosts(), share: { title: 'Blog', text: BLOG_LEAD } }
}

export const meta = () => [
  { title: `Blog · ${NAME}` },
  { name: 'description', content: BLOG_LEAD },
]

export default function Blog() {
  const { posts } = useLoaderData<typeof loader>()
  const [fw, setFramework] = useFrameworkParam()
  const years = [...new Set(posts.map((p) => yearOf(p.date)))]
  const toc: TocItem[] =
    years.length > 1 ? years.map((year) => ({ id: `year-${year}`, label: year })) : []
  return (
    <DocsLayout framework={fw} onFrameworkChange={setFramework} toc={toc}>
      <div className="bl-index">
        <p className="u-row u-eyebrow">
          Blog <span aria-hidden="true">·</span>{' '}
          <b>
            {posts.length} {posts.length === 1 ? 'post' : 'posts'}
          </b>
        </p>
        <h1 className="u-h1" data-size="big">
          Notes from the build.
        </h1>
        <p className="u-lead" data-wide="">
          {BLOG_LEAD}
        </p>

        {posts.length === 0 && <p className="u-p u-mt">No post is published yet.</p>}
        {years.map((year) => (
          <section key={year} aria-labelledby={`year-${year}`}>
            <h2 id={`year-${year}`} className="bl-year">
              {year}
            </h2>
            <ol className="u-list">
              {posts
                .filter((p) => yearOf(p.date) === year)
                .map((p) => (
                  <li key={p.slug}>
                    <Row post={p} fw={fw.id} latest={p === posts[0]} />
                  </li>
                ))}
            </ol>
          </section>
        ))}
      </div>
    </DocsLayout>
  )
}

function Row({ post, fw, latest }: { post: PostMeta; fw: string; latest: boolean }) {
  return (
    <article className="bl-row" data-latest={latest ? '' : undefined}>
      <p className="bl-row-meta">
        <time dateTime={post.date}>{shortDate(post.date)}</time>
        <span>{readingTime(post.minutes)}</span>
      </p>
      <div>
        <h3 className="bl-row-title">
          <a href={blogHref(fw, post.slug)}>{post.title}</a>
        </h3>
        <p className="bl-row-desc">{post.description}</p>
        <PostTags tags={post.tags} />
      </div>
    </article>
  )
}
