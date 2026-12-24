/** What the translated pages read, per language, and the languages and posts they have a page for. */
import { notFound } from 'hamur/app'
import { defineHandler, std } from 'hamur/server'
import { GITHUB_URL } from '../../ui-showcase/src/layout'
import { frameworks } from '../../ui-showcase/src/shared'
import { COPY, homeImage } from '../app/home/copies'
import type { Chrome } from '../app/home/chrome'
import type { Copy } from '../app/home/copy'
import { DEMOS, type Demo } from '../app/home/demos'
import { inLang, langOf, LANGS, PREFIXED, type Lang } from '../app/home/lang'
import type { App } from '../app/home/metrics'
import type { Receipt, ReceiptLine } from '../app/home/receipts'
import { loadReceipts } from '../app/home/receipts-source.server'
import { readRuns, type AppRuns } from '../app/home/runs'
import { TEST_RUN } from '../app/home/test-run'
import { postImage, type Post, type PostMeta, type Share } from '../app/lib/blog'
import { inline, loadPost, loadPosts, renderMarkdown } from '../app/lib/blog-posts.server'
import { loadChangelog } from '../app/lib/changelog-source.server'
import { exampleCode } from '../app/lib/code-blocks'
import {
  loadComponent,
  loadContent,
  propName,
  type ApiFw,
  type ComponentData,
} from '../app/lib/data'
import { readExample, stylesheetOf } from '../app/lib/examples'
import { highlightOnServer } from '../app/lib/highlight.server'
import { drawnKeys, keyRowsOf, type KeyRow } from '../app/lib/keys'
import { plain, tableOf } from '../app/lib/md'
import { UI_ON } from '../app/lib/nav'
import { pageOf, pages } from '../app/lib/pages'
import { landsAt, langOf as langOfFile } from '../app/lib/ui-code'
import { uiItemData, uiItems, uiTools } from '../app/lib/ui-data'
import { CI_URL } from '../app/lib/urls'
import { isWeb, readWebExample, webFramework } from '../app/lib/web'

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

const chrome = ({ lang, skip, home, nav, foot, wait, ci }: Copy): Chrome => ({
  lang,
  skip,
  home,
  nav,
  foot,
  wait,
  ci,
})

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
      .replace('(benchmarks)', `(${inLang(lang, '/benchmarks')})`)
      .replace('(rss)', '(/blog/rss.xml)')
      .replace('(github)', `(${GITHUB_URL}/releases)`)
      .replace('(issues)', `(${GITHUB_URL}/issues)`)
      .replace('(integrations)', '(/integrations)')
      .replace('(namespace)', `(${CI_URL})`),
  ).replace(/(<a href="https:\/\/namespace\.so[^"]*") rel="noreferrer"/g, '$1')

export interface DemoData {
  file: string
  /** What `stagePlan` reads of the component's data. */
  data: ComponentData
  keys: KeyRow[]
}

export interface FreshRelease {
  version: string
  /** HTML. */
  lines: string[]
  /** The lines are the changelog's own, which is in English. */
  english: boolean
  /** A component the release brought, by its docs id. */
  part: string | null
}

type HomeCopy = Pick<
  Copy,
  | 'title'
  | 'description'
  | 'hero'
  | 'lanes'
  | 'proof'
  | 'caps'
  | 'find'
  | 'dressed'
  | 'fresh'
  | 'server'
  | 'move'
  | 'copy'
  | 'copied'
  | 'ask'
  | 'sponsors'
  | 'closing'
>

export interface HomeData {
  t: Chrome & HomeCopy
  /** The stylesheet of the first live part. */
  styles: string | null
  demos: Record<Demo, DemoData>
  /** How many components list each key. */
  counts: Record<string, number>
  slider: {
    keys: KeyRow[]
    /** The value change's name in each framework. */ events: Record<string, string>
  }
  /** The Switch example in each framework, as highlighted HTML. */
  code: Record<string, string>
  proof: { title: string; run: string; passed: { id: string; count: string }[] }
  /** The styled layer's Switch in each framework; null where the `/ui` pages are not built. */
  styled: {
    count: number
    files: Record<string, { command: string; name: string; html: string }>
  } | null
  releases: FreshRelease[]
  share: Share
}

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((key) => [key])

/** The keys of a component's table, with every letter in the place of its `Characters` row. */
async function keysWithLetters(id: string): Promise<KeyRow[]> {
  const content = await loadContent(id)
  const typed = (tableOf(content?.sections.get('Keyboard'))?.rows ?? []).filter(([keys]) =>
    /^characters$/i.test(plain(keys)),
  )
  return [
    ...keyRowsOf(content),
    ...typed.map(([, does, part]) => ({
      chords: LETTERS,
      does: plain(does),
      part: plain(part ?? '').replace(/\W.*$/, ''),
    })),
  ]
}

async function demoOf(id: Demo): Promise<DemoData> {
  const [data, keys] = await Promise.all([loadComponent(id), keysWithLetters(id)])
  return {
    file: pageOf(id)!.file!,
    data: {
      component: data!.component,
      otherExports: [],
      parts: data!.parts.map((part) => ({
        ...part,
        props: part.props.filter(({ name }) => name === 'container' || name === 'modal'),
        dataAttributes: [],
        cssVariables: [],
        frameworkOnly: {},
      })),
    },
    keys,
  }
}

const keyCounts = async () => {
  const counts: Record<string, number> = {}
  for (const page of pages)
    for (const key of drawnKeys(keyRowsOf(await loadContent(page.id))))
      counts[key] = (counts[key] ?? 0) + 1
  return counts
}

async function switchCode() {
  const { id, file } = pageOf('switch')!
  const code = await Promise.all(
    [...frameworks, webFramework].map(async (fw) => {
      const source = isWeb(fw) ? await readWebExample(file!) : await readExample(id, fw.id, file!)
      return [fw.id, await highlightOnServer(exampleCode(source), fw.lang)]
    }),
  )
  return Object.fromEntries(code)
}

async function sliderEvents() {
  const root = (await loadComponent('slider'))!.parts.find((part) => part.name === 'Root')!
  const change = root.props.find((prop) => prop.name === 'onValueChange')!
  return Object.fromEntries(
    ([...frameworks, webFramework] as { id: ApiFw }[]).map(({ id }) => [id, propName(change, id)]),
  )
}

async function styledSwitch(): Promise<HomeData['styled']> {
  if (!UI_ON) return null
  const { item } = await uiItemData('switch')
  const tools = uiTools()
  const files = await Promise.all(
    frameworks.map(async ({ id }) => {
      const shown = item[id]!
      const [file] = shown.files.toSorted((a, b) => b.content.length - a.content.length)
      const tool = id === 'svelte' ? tools.shadcnSvelte : tools.shadcn
      return [
        id,
        {
          command: `npx ${tool} add ${shown.url}`,
          name: landsAt(file.target, id),
          html: await highlightOnServer(file.content, langOfFile(file.target)),
        },
      ]
    }),
  )
  return { count: uiItems().length, files: Object.fromEntries(files) }
}

const releasesIn = (t: Copy): FreshRelease[] =>
  loadChangelog()
    .slice(0, 3)
    .map(({ version, summary, groups }) => {
      const notes = t.fresh.notes[`ui-${version}`]
      const added = groups.find((group) => group.title === 'New components')?.items ?? []
      return {
        version,
        lines: notes?.map((line) => inline(line)) ?? [summary],
        english: !notes && t.lang !== 'en',
        part: added.find(({ page }) => page && pageOf(page)?.file)?.page ?? null,
      }
    })

function proofIn(t: Copy): HomeData['proof'] {
  const number = (n: number) => n.toLocaleString(langOf(t.lang).tag)
  const passed = Object.entries(TEST_RUN.passed)
  return {
    title: t.proof.title
      .replace('{passed}', number(passed.reduce((sum, [, count]) => sum + count, 0)))
      .replace('{failed}', number(TEST_RUN.failed)),
    run: t.proof.run
      .replace('{date}', dateIn(t.lang, TEST_RUN.date, 'long', true))
      .replace('{browser}', number(TEST_RUN.chromium)),
    passed: passed.map(([id, count]) => ({ id, count: number(count) })),
  }
}

export const getHome = defineHandler({
  method: 'GET',
  input: inLanguage,
  async handler({ lang }): Promise<HomeData> {
    const t = COPY[lang]
    const { title, description, hero, lanes, proof, caps, find, dressed, server, move } = t
    const { copy, copied, ask, sponsors, closing } = t
    const [styles, demos, counts, keys, events, code, styled] = await Promise.all([
      stylesheetOf(DEMOS[0]),
      Promise.all(DEMOS.map(async (id) => [id, await demoOf(id)] as const)),
      keyCounts(),
      keysWithLetters('slider'),
      sliderEvents(),
      switchCode(),
      styledSwitch(),
    ])
    return {
      t: {
        ...chrome(t),
        title,
        description,
        hero,
        lanes,
        proof,
        caps,
        find,
        dressed,
        server,
        move,
        copy,
        copied,
        closing,
        fresh: { ...t.fresh, notes: {} },
        ask: {
          ...ask,
          list: ask.list.map(([question, answer]) => [question, linked(lang, answer)]),
        },
        sponsors: { ...sponsors, text: linked(lang, sponsors.text) },
      },
      styles,
      demos: Object.fromEntries(demos) as HomeData['demos'],
      counts,
      slider: { keys, events },
      code,
      proof: proofIn(t),
      styled,
      releases: releasesIn(t),
      share: { ...t.share, image: homeImage(lang) },
    }
  },
})

export interface ShownRelease extends Pick<
  Receipt,
  'id' | 'kind' | 'version' | 'date' | 'latest' | 'line' | 'groups'
> {
  /** The date without and with its year. */
  shown: string
  full: string
  /** HTML. */
  lead: string
  breaking: ReceiptLine[]
  notes: { title: string; html: string }[]
}

export interface ChangelogData {
  t: Chrome & Pick<Copy, 'changelog'>
  /** HTML. */
  older: string
  releases: ShownRelease[]
  share: Share
}

const CHANGELOG = 'CHANGELOG.md'

async function releaseIn(
  lang: Lang,
  { id, kind, version, date, latest, line, lead, groups, notes }: Receipt,
): Promise<ShownRelease> {
  return {
    id,
    kind,
    version,
    date,
    latest,
    line,
    shown: dateIn(lang, date, 'long'),
    full: dateIn(lang, date, 'long', true),
    lead: (await renderMarkdown(lead, CHANGELOG)).html,
    breaking: groups.find(({ title }) => title === 'Breaking Changes')?.lines ?? [],
    groups: groups.filter(({ title }) => title !== 'Breaking Changes'),
    notes: await Promise.all(
      notes.map(async ({ title, text }) => ({
        title,
        html: (await renderMarkdown(text, CHANGELOG)).html,
      })),
    ),
  }
}

export const getChangelog = defineHandler({
  method: 'GET',
  input: inLanguage,
  async handler({ lang }): Promise<ChangelogData> {
    const t = COPY[lang]
    const { ui, server } = loadReceipts()
    const releases = [...ui, ...server].toSorted((a, b) => b.date.localeCompare(a.date))
    return {
      t: { ...chrome(t), changelog: t.changelog },
      older: linked(lang, t.changelog.older),
      releases: await Promise.all(releases.map((release) => releaseIn(lang, release))),
      // The notes are in English under every language, so the English page is the one to list.
      share: {
        title: t.changelog.title,
        text: t.changelog.text,
        image: '/og/changelog.png',
        path: '/changelog',
      },
    }
  },
})

export interface BenchmarksData {
  t: Chrome & Pick<Copy, 'benchmarks'>
  apps: Record<App, AppRuns>
  /** The size of Hamur's own source in each app. */
  sources: Record<App, string>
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
    const { newest, apps, sources, navigation } = readRuns(lang, words, (iso, month) =>
      dateIn(lang, iso, month),
    )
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
      measured: inline(
        words.measured
          .replace('{date}', dateIn(lang, newest.date, 'long', true))
          .replace('{commit}', commit),
      ),
      wrong: linked(lang, words.wrong),
      how: [...words.how.lines.map(fill), ...(navigation ? [words.how.nav] : [])],
      share: {
        title: words.title.replace('\n', ' '),
        text: words.text,
        image: '/og/benchmarks.png',
      },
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
  next: string
  posts: Shown<PostMeta>[]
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
      next: linked(lang, t.blog.next),
      posts: (await loadPosts()).map((post) => postIn(lang, post)),
      share: { title: t.blog.title, text: lead.replace(/<[^>]+>/g, ''), image: homeImage(lang) },
    }
  },
})

export interface PostData extends Shown<Post> {
  t: BlogCopy
  /** HTML. */
  soon: string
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
      soon: linked(lang, t.blog.soon),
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
