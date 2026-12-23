/** What the bakery's pages read, per language, and the languages and posts they have a page for. */
import { notFound } from 'hamur/app'
import { defineHandler, std } from 'hamur/server'
import { GITHUB_URL } from '../../ui-showcase/src/layout'
import { COPY, homeImage } from '../app/home/copies'
import type { Chrome } from '../app/home/chrome'
import type { Copy } from '../app/home/copy'
import { inLang, langOf, LANGS, PREFIXED, type Lang } from '../app/home/lang'
import type { App } from '../app/home/metrics'
import type { Receipt } from '../app/home/receipts'
import { loadReceipts } from '../app/home/receipts-source.server'
import { readRuns, type AppRuns } from '../app/home/runs'
import { postImage, type Post, type PostMeta, type Share } from '../app/lib/blog'
import { inline, loadPost, loadPosts, loadSliced } from '../app/lib/blog-posts.server'

const language = std.enum(LANGS.map(({ code }) => code))
const inLanguage = std.object({ lang: language })

export const listLangParams = defineHandler({
  method: 'GET',
  handler: () => PREFIXED.map((lang) => ({ lang })),
})

export const listPostParams = defineHandler({
  method: 'GET',
  handler: async () => (await loadPosts()).map(({ slug }) => ({ slug })),
})

export const listLangPostParams = defineHandler({
  method: 'GET',
  handler: async () =>
    (await loadPosts()).flatMap(({ slug }) => PREFIXED.map((lang) => ({ lang, slug }))),
})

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
      .replace('(github)', `(${GITHUB_URL}/releases)`)
      .replace('(issues)', `(${GITHUB_URL}/issues)`),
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

export const getHome = defineHandler({
  method: 'GET',
  input: inLanguage,
  handler({ lang }): HomeData {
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
    return { t, versions: { ui: part(ui), server: part(server) }, share: { ...t.share, image: homeImage(lang) } }
  },
})

export interface ChangelogData {
  t: Chrome & Pick<Copy, 'changelog'> & { latest: string }
  /** HTML. */
  older: string
  receipts: (Receipt & { shown: string })[]
  share: Share
}

export const getChangelog = defineHandler({
  method: 'GET',
  input: inLanguage,
  handler({ lang }): ChangelogData {
    const t = COPY[lang]
    const { ui, server } = loadReceipts()
    return {
      t: { ...chrome(t), changelog: t.changelog, latest: t.fresh.latest },
      older: linked(lang, t.changelog.older),
      receipts: [...ui, ...server]
        .toSorted((a, b) => b.date.localeCompare(a.date))
        .map((receipt) => ({ ...receipt, shown: dateIn(lang, receipt.date, 'long') })),
      // The notes are in English under every language, so the English page is the one to list.
      share: { title: t.changelog.title, text: t.changelog.text, image: '/og/changelog.png', path: '/changelog' },
    }
  },
})

export interface BenchmarksData {
  t: Chrome & Pick<Copy, 'benchmarks'>
  apps: Record<App, AppRuns>
  /** The size of Hamur's own source in each app. */
  sources: Record<App, string>
  /** The newest run measured page changes. */
  navigation: boolean
  /** HTML. */
  measured: string
  wrong: string
  how: string[]
  share: Share
}

export const getBenchmarks = defineHandler({
  method: 'GET',
  input: inLanguage,
  handler({ lang }): BenchmarksData {
    const t = COPY[lang]
    const words = t.benchmarks
    const { newest, apps, sources, navigation, versions } = readRuns(lang, words, (iso, month) => dateIn(lang, iso, month))
    const commit = `[${newest.commit.slice(0, 7)}](${GITHUB_URL}/commit/${newest.commit})`
    const fill = (line: string) =>
      line
        .replace('{machine}', newest.machine)
        .replace('{node}', newest.node.split('.')[0])
        .replace('{bun}', newest.bun)
    return {
      t: { ...chrome(t), benchmarks: words },
      apps,
      sources,
      navigation,
      measured: inline(
        words.measured.replace('{date}', dateIn(lang, newest.date, 'long', true)).replace('{commit}', commit),
      ),
      wrong: linked(lang, words.wrong),
      how: [...words.how.lines.map(fill), ...(navigation ? [words.how.nav] : []), versions],
      share: { title: words.title.replace('\n', ' '), text: words.text, image: '/og/benchmarks.png' },
    }
  },
})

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

export const getBlog = defineHandler({
  method: 'GET',
  input: inLanguage,
  async handler({ lang }): Promise<BlogData> {
    const t = COPY[lang]
    const lead = linked(lang, t.blog.text)
    return {
      t: { ...chrome(t), blog: t.blog },
      lead,
      posts: (await loadSliced()).map((post) => postIn(lang, post)),
      share: { title: t.blog.title, text: lead.replace(/<[^>]+>/g, ''), image: homeImage(lang) },
    }
  },
})

export interface PostData extends Shown<Post> {
  t: BlogCopy
  share: Share
}

export const getPost = defineHandler({
  method: 'GET',
  input: std.object({ lang: language, slug: std.string() }),
  async handler({ lang, slug }): Promise<PostData> {
    const post = await loadPost(slug)
    if (!post) notFound('No such post')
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
        image: postImage(post.slug),
        path: `/blog/${post.slug}`,
        article: { published: post.date, author: post.author, tags: post.tags },
      },
    }
  },
})