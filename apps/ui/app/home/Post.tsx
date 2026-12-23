/** One post of the blog, its sections as numbered keys on the wall. */
import { useHead } from '@hamur/adapter-react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import type { PostData } from '../../server/home'
import { TocCase, Wall } from '../components/parts'
import { Article, Shell } from '../components/Shell'
import { useCopyCode } from '../lib/copy-code'
import { inLang } from './lang'
import '../lib/blog.css'

export default function Post({ t, soon, ...post }: PostData) {
  const words = t.blog
  useHead({ title: post.title, meta: [{ name: 'description', content: post.description }] })
  const [copied, onCode] = useCopyCode()
  const all = inLang(t.lang, '/blog')
  const edit = `${GITHUB_URL}/blob/HEAD/apps/ui/content/blog/${post.slug}.md`
  const near = [
    { rel: 'prev', label: words.older, link: post.older, none: words.first },
    { rel: 'next', label: words.newer, link: post.newer, none: soon },
  ]
  return (
    <Shell area="blog" t={t} path={`/blog/${post.slug}`}>
      <Wall
        crumb={<a href={all}>{t.nav.blog}</a>}
        title={<span className="bl-title">{post.title}</span>}
        lead={post.description}
      >
        <p className="bl-by">
          <a href={`https://github.com/${post.author}`} rel="noreferrer">
            {post.author}
          </a>{' '}
          · <time dateTime={post.date}>{post.shown}</time> ·{' '}
          <span>{words.minutes.replace('{n}', String(post.minutes))}</span>
        </p>
        <TocCase items={post.toc} />
      </Wall>
      <Article
        toc={post.toc}
        links={[
          { href: edit, label: words.edit },
          { href: '/blog/rss.xml', label: 'RSS' },
        ]}
      >
        {words.english && <p className="bl-english">{words.english}</p>}
        {/* The click handler is only for the code blocks' Copy buttons, which are buttons. */}
        <div
          lang="en"
          className="u-prose bl-prose"
          onClick={onCode}
          dangerouslySetInnerHTML={{ __html: post.html }}
        />
        <span role="status" className="sr">
          {copied ? 'Code copied' : ''}
        </span>
        <p className="bl-end">
          <a href={edit} rel="noreferrer">
            {words.edit}
          </a>
          <a href={all}>{words.all}</a>
        </p>
        <nav className="u-pager" aria-label={`${words.older}, ${words.newer}`} data-k="end">
          {near.map(({ rel, label, link, none }) =>
            link ? (
              <a key={rel} rel={rel} href={inLang(t.lang, `/blog/${link.slug}`)}>
                <span>{label}</span>
                {link.title}
              </a>
            ) : (
              <p key={rel} className="bl-none">
                <span>{label}</span>
                <span dangerouslySetInnerHTML={{ __html: none }} />
              </p>
            ),
          )}
        </nav>
      </Article>
    </Shell>
  )
}
