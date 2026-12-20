import type { Metric } from './metrics'
import type { ReceiptGroup } from './receipts'
import type { Lang } from './lang'

export type Station = [title: string, text: string]

/** What the bakery's pages say in one language. `\n` breaks a title's line, `**` makes text strong. */
export interface Copy {
  lang: Lang
  title: string
  description: string
  share: { title: string; text: string }
  skip: string
  home: string
  nav: {
    label: string
    language: string
    changelog: string
    benchmarks: string
    blog: string
    snow: string
    menu: string
  }
  hero: {
    title: string
    lead: string
    shift: string
    move: string
    sack: string
    packages: string
    dependencies: string
    paid: string
  }
  stations: Station[]
  scenes: {
    dependencies: string
    saved: string
    steps: string[]
    cached: string
    orders: [what: string, when: string][]
    letter: string
    chore: [string, string]
    news: [string, string]
    slices: string
    buy: string
  }
  cut: { title: string; text: string; crust: string; crustText: string; crumb: string }
  label: {
    title: string
    text: string
    more: string
    bag: string
    package: string
    dependencies: string
    adapters: string
    modules: string
    total: string
    serve: string
  }
  two: {
    title: string
    ui: string
    uiDocs: string
    server: string
    serverDocs: string
    command: string
  }
  shelf: { title: string; text: string; baked: string; all: string }
  fresh: {
    title: string
    text: string
    ui: string
    server: string
    latest: string
    /** A release's lines by its id; one without lines shows the changelog's English summary. */
    notes: Record<string, string[]>
  }
  move: {
    title: string
    text: string
    from: string
    other: string
    goal: string
    check: string
    move: string
    prompt: string
    copyPrompt: string
  }
  copy: string
  copied: string
  failed: string
  sponsors: { title: string; text: string; join: string; you: string; ci: string }
  ask: { title: string; list: [question: string, answer: string][] }
  foot: {
    docs: string
    uiDocs: string
    serverDocs: string
    community: string
    news: string
    npmx: string
    sponsors: string
    privacy: string
    brand: string
  }
  changelog: {
    title: string
    text: string
    /** Says that the notes are in English; English has none. */
    english?: string
    show: string
    all: string
    update: string
    groups: Record<ReceiptGroup, string>
    marks: { new: string; better: string; fixed: string; changed: string }
    total: string
    older: string
    bye: string
  }
  benchmarks: {
    title: string
    text: string
    /** Holds `{date}` and `{commit}`. */
    measured: string
    app: string
    /** Holds `{runtime}`. */
    on: string
    /** The note of `install` holds `{size}`; the notes of the two p99 figures explain p99. */
    metrics: Record<Metric, [title: string, note: string]>
    islands: string
    shorter: string
    longer: string
    /** What the navigation figures stand for. */
    phone: [title: string, text: string]
    reload: string
    time: [title: string, text: string]
    past: [title: string, text: string]
    run: string
    commit: string
    ran: string
    table: string
    framework: string
    /** The lines hold `{machine}`, `{node}` and `{bun}`. */
    how: { title: string; lines: string[]; nav: string }
    bake: [title: string, text: string]
    report: string
    wrong: string
  }
  blog: {
    title: string
    text: string
    english?: string
    all: string
    minutes: string
    slices: string
    left: string
    last: string
    eaten: string
    end: string
    edit: string
    older: string
    newer: string
    /** A post's title and description by its slug; one that is not here shows the English ones. */
    posts: Record<string, [title: string, description: string]>
  }
  /** The labels of links.ts by their English text; one that is not here stays as it is. */
  links: Record<string, string>
}

/** The part of the copy every page's header, footer and controls read. */
export type Chrome = Pick<Copy, 'lang' | 'skip' | 'home' | 'nav' | 'foot'>
