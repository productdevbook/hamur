/** One post of the blog. Its sections are the slices of a loaf, eaten as the reader goes down. */
import { useHead } from '@hamur/adapter-react'
import { useEffect, useRef, useState } from 'react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { useCopyCode } from '../lib/copy-code'
import { inLang } from './lang'
import type { PostData } from '../../server/home'
import '../lib/blog.css'
import { MORE, Page, WRAP } from './parts'

/** How many sections are behind the reader, and which one is being read. */
function useSlices(ids: string[]) {
  const [at, setAt] = useState({ eaten: 0, on: -1 })
  const prose = useRef<HTMLDivElement>(null)
  const key = ids.join()
  useEffect(() => {
    if (!key) return
    let frame = 0
    const read = () => {
      frame = 0
      const line = innerHeight * 0.35
      const tops = key
        .split(',')
        .map((id) => document.getElementById(id)!.getBoundingClientRect().top)
      const ends = [...tops.slice(1), prose.current!.getBoundingClientRect().bottom]
      const eaten = ends.filter((end) => end < line).length
      const on = eaten < tops.length && tops[eaten] < line ? eaten : -1
      setAt((now) => (now.eaten === eaten && now.on === on ? now : { eaten, on }))
    }
    const wake = () => {
      frame ||= requestAnimationFrame(read)
    }
    wake()
    addEventListener('scroll', wake, { passive: true })
    addEventListener('resize', wake)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', wake)
      removeEventListener('resize', wake)
    }
  }, [key])
  return [prose, at] as const
}

export default function Post({ t, ...post }: PostData) {
  const words = t.blog
  useHead({ title: post.title, meta: [{ name: 'description', content: post.description }] })
  const [copied, onProseClick] = useCopyCode()
  const slices = post.toc.filter((heading) => !heading.depth)
  const [prose, { eaten, on }] = useSlices(slices.map(({ id }) => id))
  const left = slices.length - eaten
  const near = [
    [post.older, words.older, 'prev'],
    [post.newer, words.newer, 'next'],
  ] as const
  return (
    <Page t={t} page="blog" path={`/blog/${post.slug}`}>
      <article className={WRAP}>
        <header className="border-b border-[var(--line-strong)] pt-[clamp(16px,2.4vw,36px)] pb-[clamp(20px,2vw,32px)]">
          <a href={inLang(t.lang, '/blog')} className={MORE}>
            {words.all}
          </a>
          <h1 className="mt-3.5 max-w-250 text-[clamp(38px,5vw,72px)]/[1.04]">{post.title}</h1>
          <p className="mt-7 max-w-190 text-[clamp(19px,1.7vw,23px)]/normal">{post.description}</p>
          <p className="mt-7 flex flex-wrap gap-x-7 gap-y-1.5 text-lg font-semibold">
            <a href={`https://github.com/${post.author}`}>{post.author}</a>
            <time dateTime={post.date}>{post.shown}</time>
            <span>{words.minutes.replace('{n}', String(post.minutes))}</span>
          </p>
        </header>
        <div className="gap-x-[clamp(40px,7vw,120px)] pb-[clamp(64px,8vw,112px)] lg:grid lg:grid-cols-[250px_minmax(0,720px)] lg:pt-[clamp(48px,6vw,88px)]">
          {slices.length > 0 && (
            <nav
              className="sticky self-start max-lg:top-[var(--head)] max-lg:z-2 max-lg:mx-[calc(clamp(20px,5vw,72px)*-1)] max-lg:mb-10 max-lg:bg-[light-dark(#fbe9c6,#243660)] max-lg:px-[clamp(20px,5vw,72px)] max-lg:py-3 lg:top-[calc(var(--head)+28px)]"
              aria-labelledby="slices-left"
            >
              <p
                id="slices-left"
                className="font-title text-lg/[1.15] font-black lg:text-2xl/[1.15]"
              >
                {left > 1
                  ? words.left.replace('{n}', String(left))
                  : left
                    ? words.last
                    : words.eaten}
              </p>
              <ol
                lang="en"
                className="mt-2 grid gap-2 max-lg:auto-cols-fr max-lg:grid-flow-col lg:mt-4"
              >
                {slices.map(({ id, label }, i) => (
                  <li
                    key={id}
                    className="group"
                    data-slice={i < eaten ? 'eaten' : i === on ? 'on' : undefined}
                  >
                    <a
                      href={`#${id}`}
                      className="flex min-h-11 items-center gap-3.5 text-base/[1.25] font-semibold no-underline max-lg:justify-center lg:min-h-12"
                    >
                      <i
                        aria-hidden="true"
                        className="h-9 w-full max-w-13 flex-none rounded-t-2xl rounded-b-md border-5 border-rim bg-[#f6dcab] group-data-[slice=eaten]:border-2 group-data-[slice=eaten]:border-dashed group-data-[slice=eaten]:border-[light-dark(#a65a1e,#d9993f)] group-data-[slice=eaten]:bg-transparent group-data-[slice=on]:border-brick group-data-[slice=on]:bg-butter lg:h-10.5 lg:w-11"
                      />
                      <span className="group-hover:underline group-data-[slice=eaten]:text-[var(--muted)] max-lg:absolute max-lg:size-px max-lg:overflow-hidden max-lg:[clip-path:inset(50%)]">
                        {label}
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <div className="min-w-0 lg:col-start-2">
            {words.english && <p className="mb-6 text-[17px] font-semibold">{words.english}</p>}
            {/* The click handler is only for the code blocks' Copy buttons, which are buttons. */}
            <div
              ref={prose}
              lang="en"
              className="bl-prose"
              onClick={onProseClick}
              dangerouslySetInnerHTML={{ __html: post.html }}
            />
            <span role="status" className="sr">
              {copied ? 'Code copied' : ''}
            </span>
          </div>
        </div>
        <footer
          className="mb-[clamp(64px,8vw,112px)] flex flex-wrap items-center gap-x-9 gap-y-2.5 border-t border-[var(--line-strong)] pt-7 text-lg/[1.4] font-semibold *:[a]:py-2.5"
          data-k="end"
        >
          <p className="mr-auto font-title text-[28px]/[1.2] font-black">{words.end}</p>
          {near.map(
            ([link, label, rel]) =>
              link && (
                <a key={rel} href={inLang(t.lang, `/blog/${link.slug}`)} rel={rel}>
                  {label}: {link.title}
                </a>
              ),
          )}
          <a href={`${GITHUB_URL}/blob/HEAD/apps/ui/content/blog/${post.slug}.md`}>{words.edit}</a>
          <a href={inLang(t.lang, '/blog')}>{words.all}</a>
        </footer>
      </article>
    </Page>
  )
}
