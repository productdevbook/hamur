/** The blog's list: every post of `content/blog`, the newest first, each with its loaf of slices. */
import { useHead } from '@hamur/adapter-react'
import { alternates, inLang } from './lang'
import type { BlogData } from '../../server/home'
import { Page, WRAP } from './parts'

export default function Blog({ t, lead, posts, share }: BlogData) {
  const words = t.blog
  useHead({
    title: words.title,
    meta: [{ name: 'description', content: share.text }],
    link: alternates('/blog'),
  })
  return (
    <Page t={t} page="blog" path="/blog">
      <div className={WRAP}>
        <div className="pt-[clamp(40px,6vw,88px)] pb-[clamp(48px,6vw,80px)]">
          <h1 className="text-[clamp(44px,6vw,84px)]/none">{words.title}</h1>
          <p
            className="mt-5.5 max-w-150 text-xl/[1.55] [&_a]:font-semibold"
            dangerouslySetInnerHTML={{ __html: lead }}
          />
        </div>
        <ol className="pb-[clamp(96px,12vw,176px)]">
          {posts.map((post) => (
            <li key={post.slug}>
              <a
                href={inLang(t.lang, `/blog/${post.slug}`)}
                className="group grid items-end gap-x-[clamp(32px,6vw,88px)] gap-y-6 border-t border-[var(--line-strong)] pt-10 pb-12 no-underline md:grid-cols-[minmax(0,1fr)_270px]"
              >
                <div>
                  <time dateTime={post.date} className="text-[17px]">
                    {post.shown}
                  </time>
                  <h2 className="mt-3.5 text-[clamp(30px,3.4vw,46px)]/[1.08] decoration-[#d9993f] decoration-3 underline-offset-[0.12em] group-hover:underline">
                    {post.title}
                  </h2>
                  <p className="mt-4 max-w-150 text-[19px]/[1.55]">{post.description}</p>
                </div>
                <div className="max-w-67.5 md:max-w-none">
                  <div className="flex gap-1 border-b-4 border-[var(--fg)]" aria-hidden="true">
                    {Array.from({ length: post.slices }, (_, i) => (
                      <i
                        key={i}
                        className="h-13.5 flex-1 rounded-t-2xl rounded-b-[5px] border-5 border-rim bg-cream motion-safe:transition-transform motion-safe:duration-250 motion-safe:last:group-hover:translate-x-2 motion-safe:last:group-hover:rotate-10"
                      />
                    ))}
                  </div>
                  <small className="mt-3 flex flex-wrap justify-between gap-x-5 gap-y-1 text-[17px]">
                    <span>{words.slices.replace('{n}', String(post.slices))}</span>
                    <span>{words.minutes.replace('{n}', String(post.minutes))}</span>
                  </small>
                </div>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </Page>
  )
}
