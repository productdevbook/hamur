/** What the loads of the bakery's pages return, per language. Only the loads import it. */
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import type { Post, PostMeta, Share } from '../lib/blog'
import { inline } from '../lib/blog-posts'
import { de } from './copy.de'
import { en } from './copy.en'
import { es } from './copy.es'
import { fr } from './copy.fr'
import { ja } from './copy.ja'
import { ko } from './copy.ko'
import { pt } from './copy.pt'
import { ru } from './copy.ru'
import { tr } from './copy.tr'
import { zh } from './copy.zh'
import type { Chrome, Copy } from './copy'
import { inLang, langOf, type Lang } from './lang'
import type { Receipt } from './receipts'
import { loadReceipts } from './receipts-source'

const COPY: Record<Lang, Copy> = { de, en, es, fr, ja, ko, pt, ru, tr, zh }

const chrome = ({ lang, skip, home, nav, foot }: Copy): Chrome => ({ lang, skip, home, nav, foot })

const dateIn = (lang: Lang, iso: string, month: 'short' | 'long', year = false) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : langOf(lang).tag, {
    day: 'numeric',
    month,
    ...(year && { year: 'numeric' }),
    timeZone: 'UTC',
  })

const linked = (lang: Lang, text: string) =>
  inline(
    text
      .replace('(changelog)', `(${inLang(lang, '/changelog')})`)
      .replace('(github)', `(${GITHUB_URL}/releases)`),
  )

export interface FreshRelease {
  version: string
  date: string
  shown: string
  /** HTML. */
  lines: string[]
  /** The lines are the changelog's own, which is in English. */
  english: boolean
}

export interface HomeData {
  t: Copy
  versions: Record<'ui' | 'server', { version: string; baked: string; fresh: FreshRelease[] }>
  share: Share
}

export function homeData(lang: Lang): HomeData {
  const t = COPY[lang]
  const part = (receipts: Receipt[]) => ({
    version: receipts[0].version,
    baked: t.shelf.baked.replace('{date}', dateIn(lang, receipts[0].date, 'long', true)),
    fresh: receipts.slice(0, 3).map(({ id, version, date, summary }) => {
      const notes = t.fresh.notes[id]
      return {
        version,
        date,
        shown: dateIn(lang, date, 'short'),
        lines: notes?.map(inline) ?? summary,
        english: !notes && lang !== 'en',
      }
    }),
  })
  const { ui, server } = loadReceipts()
  return { t, versions: { ui: part(ui), server: part(server) }, share: t.share }
}

export interface ChangelogData {
  t: Chrome & Pick<Copy, 'changelog'> & { latest: string }
  /** HTML. */
  older: string
  receipts: (Receipt & { shown: string })[]
  share: Share
}

export function changelogData(lang: Lang): ChangelogData {
  const t = COPY[lang]
  const { ui, server } = loadReceipts()
  return {
    t: { ...chrome(t), changelog: t.changelog, latest: t.fresh.latest },
    older: linked(lang, t.changelog.older),
    receipts: [...ui, ...server]
      .toSorted((a, b) => b.date.localeCompare(a.date))
      .map((receipt) => ({ ...receipt, shown: dateIn(lang, receipt.date, 'long') })),
    // The notes are in English under every language, so the English page is the one to list.
    share: { title: t.changelog.title, text: t.changelog.text, path: '/changelog' },
  }
}

type Shown<T> = T & { shown: string }

const postIn = <T extends PostMeta>(lang: Lang, post: T): Shown<T> => {
  const [title, description] = COPY[lang].blog.posts[post.slug] ?? [post.title, post.description]
  return { ...post, title, description, shown: dateIn(lang, post.date, 'long', true) }
}

type BlogCopy = Chrome & Pick<Copy, 'blog'>

export interface BlogData {
  t: BlogCopy
  /** HTML. */
  lead: string
  posts: (Shown<PostMeta> & { slices: number })[]
  share: Share
}

export function blogData(lang: Lang, posts: (PostMeta & { slices: number })[]): BlogData {
  const t = COPY[lang]
  const lead = linked(lang, t.blog.text)
  return {
    t: { ...chrome(t), blog: t.blog },
    lead,
    posts: posts.map((post) => postIn(lang, post)),
    share: { title: t.blog.title, text: lead.replace(/<[^>]+>/g, '') },
  }
}

export interface PostData extends Shown<Post> {
  t: BlogCopy
  share: Share
}

export function postData(lang: Lang, post: Post, image: string): PostData {
  const t = COPY[lang]
  const shown = postIn(lang, post)
  const near = (link: Post['older']) =>
    link && { ...link, title: t.blog.posts[link.slug]?.[0] ?? link.title }
  return {
    ...shown,
    older: near(post.older),
    newer: near(post.newer),
    t: { ...chrome(t), blog: t.blog },
    share: {
      title: post.title,
      text: post.description,
      image,
      path: `/blog/${post.slug}`,
      article: { published: post.date, author: post.author, tags: post.tags },
    },
  }
}
