import { ENGLISH, type WaitWords } from '../lib/wait-words'
import type { Lang } from './lang'

/** What the header, the menus and the footer say in one language. */
export interface Chrome {
  lang: Lang
  skip: string
  home: string
  nav: {
    label: string
    product: string
    docs: string
    components: string
    styled: string
    changelog: string
    benchmarks: string
    blog: string
    search: string
    framework: string
    language: string
    theme: string
    menu: string
    close: string
  }
  foot: {
    about: string
    docs: string
    uiDocs: string
    serverDocs: string
    integrations: string
    news: string
    community: string
    project: string
    npmx: string
    sponsors: string
    apply: string
    privacy: string
    brand: string
    fonts: string
    snow: string
  }
  wait: WaitWords
  /** The run of the CI workflow above the footer. */
  ci: {
    label: string
    run: string
    playing: string
    /** Follow the count of the tests that passed; `result` holds `{failed}`. */
    passed: string
    result: string
    /** Holds `{jobs}` and `{minutes}`. */
    jobs: string
    /** Holds `{at}` and `{minutes}`. */
    minute: string
    /** Between either of the two and the name of the company whose machines ran it. */
    on: string
  }
}

/** The pages that are only in English say this; copy.en.ts takes it too. */
export const CHROME: Chrome = {
  lang: 'en',
  skip: 'Skip to content',
  home: 'hamur home',
  nav: {
    label: 'Main',
    product: 'Product',
    docs: 'Docs',
    components: 'Components',
    styled: 'Styled',
    changelog: 'Changelog',
    benchmarks: 'Benchmarks',
    blog: 'Blog',
    search: 'Search',
    framework: 'Framework',
    language: 'Language',
    theme: 'Dark mode',
    menu: 'Open navigation',
    close: 'Close navigation',
  },
  foot: {
    about: 'Hamur is free and MIT licensed. The components are a port of Base UI.',
    docs: 'Docs',
    uiDocs: 'UI docs',
    serverDocs: 'Server docs',
    integrations: 'Integrations',
    news: 'News',
    community: 'Community',
    project: 'Project',
    npmx: 'Packages on npmx',
    sponsors: 'Sponsors',
    apply: 'Early access',
    privacy: 'Privacy',
    brand: 'Brand',
    fonts: 'Fonts',
    snow: 'Let it snow',
  },
  wait: ENGLISH,
  ci: {
    label: 'The CI run behind this site',
    run: 'Run CI again',
    playing: 'Playing it again',
    passed: 'tests passed',
    result: 'tests passed, {failed} failed',
    jobs: '{jobs} jobs in {minutes} minutes',
    minute: 'Minute {at} of {minutes}',
    on: 'on',
  },
}
