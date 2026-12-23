/** The blog's list: the newest post of `content/blog` on the wall, the others under it. */
import { useHead } from '@hamur/adapter-react'
import type { BlogData } from '../../server/home'
import { Wall } from '../components/parts'
import { Shell } from '../components/Shell'
import { CoreDrawing } from './CoreDrawing'
import { alternates, inLang } from './lang'
import '../lib/blog.css'

export default function Blog({ t, lead, next, posts, share }: BlogData) {
  const words = t.blog
  useHead({
    title: words.title,
    meta: [{ name: 'description', content: share.text }],
    link: alternates('/blog'),
  })
  const [newest, ...others] = posts
  const by = (post: BlogData['posts'][number]) => (
    <p className="bl-by">
      <time dateTime={post.date}>{post.shown}</time> ·{' '}
      <span>{words.minutes.replace('{n}', String(post.minutes))}</span>
    </p>
  )
  return (
    <Shell area="blog" t={t} path="/blog">
      <Wall title={words.title} lead={<span dangerouslySetInnerHTML={{ __html: lead }} />}>
        <a className="bl-newest" href={inLang(t.lang, `/blog/${newest.slug}`)}>
          <div className="bl-art">
            <CoreDrawing />
          </div>
          <div>
            <h2>{newest.title}</h2>
            <p>{newest.description}</p>
            {by(newest)}
          </div>
        </a>
      </Wall>
      <section className="u-split">
        <h2>{others.length > 0 ? words.all : words.one}</h2>
        <div className="u-prose">
          {others.length > 0 && (
            <ul className="bl-list">
              {others.map((post) => (
                <li key={post.slug}>
                  <h3>
                    <a href={inLang(t.lang, `/blog/${post.slug}`)}>{post.title}</a>
                  </h3>
                  <p>{post.description}</p>
                  {by(post)}
                </li>
              ))}
            </ul>
          )}
          <p dangerouslySetInnerHTML={{ __html: next }} />
        </div>
      </section>
    </Shell>
  )
}
