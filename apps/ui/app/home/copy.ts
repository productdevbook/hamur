import type { Metric } from './metrics'
import type { ReceiptGroup } from './receipts'
import type { Chrome } from './chrome'
import type { CapId } from '../components/SwitchDrawing'
import type { Demo } from './demos'

/** What the translated pages say in one language. `\n` breaks a title's line, `**` makes text strong. */
export interface Copy extends Chrome {
  title: string
  description: string
  share: { title: string; text: string }
  hero: {
    title: string
    lead: string
    start: string
    /** Holds `{n}`. */
    all: string
    component: string
    /** What to press, over the keys of each live part. */
    notes: Record<Demo, string>
    /** How many keys answer now; both hold `{n}`. */
    one: string
    many: string
    legend: string
  }
  lanes: {
    title: string
    lead: string
    keys: string
    hint: string
    /** Holds `{framework}`. */
    code: string
  }
  proof: {
    /** Holds `{passed}` and `{failed}`. */
    title: string
    /** Holds `{date}` and `{browser}`. */
    run: string
    core: string
  }
  caps: {
    title: string
    lead: string
    group: string
    names: Record<CapId, string>
    drawing: string
    look: string
    work: string
    line: string
    bare: string
    email: string
    size: string
    options: string
    items: [string, string]
  }
  find: {
    title: string
    label: string
    /** Holds `{n}`. */
    filter: string
    group: string
    /** The groups of lib/pages.ts by their English name. */
    groups: Record<string, string>
    none: string
    /** Holds `{name}`. */
    open: string
    nokeys: string
  }
  dressed: {
    title: string
    /** Holds `{n}`. */
    lead: string
    run: string
    ask: string
    /** Holds `{file}`. */
    done: string
    empty: string
    web: string
    layer: string
    theme: string
  }
  fresh: {
    title: string
    release: string
    /** Holds `{version}`. */
    read: string
    latest: string
    /** A release's lines by its id; one without lines shows the changelog's English summary. */
    notes: Record<string, string[]>
  }
  server: { lead: string; need: string; go: string; both: string }
  move: {
    from: string
    other: string
    goal: string
    check: string
    move: string
    prompt: string
  }
  copy: string
  copied: string
  ask: { title: string; list: [question: string, answer: string][] }
  sponsors: { title: string; text: string; you: string }
  closing: { title: string; all: string }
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
}
