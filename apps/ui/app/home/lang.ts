/** The languages of the translated pages, A to Z by their own names. English has no prefix in its addresses. */
export const LANGS = [
  { code: 'de', tag: 'de', name: 'Deutsch', english: 'German', locale: 'de_DE' },
  { code: 'en', tag: 'en', name: 'English', english: 'English', locale: 'en_US' },
  { code: 'es', tag: 'es', name: 'Español', english: 'Spanish', locale: 'es_ES' },
  { code: 'fr', tag: 'fr', name: 'Français', english: 'French', locale: 'fr_FR' },
  { code: 'pt', tag: 'pt-BR', name: 'Português', english: 'Brazilian Portuguese', locale: 'pt_BR' },
  { code: 'tr', tag: 'tr', name: 'Türkçe', english: 'Turkish', locale: 'tr_TR' },
  { code: 'ru', tag: 'ru', name: 'Русский', english: 'Russian', locale: 'ru_RU' },
  { code: 'ko', tag: 'ko', name: '한국어', english: 'Korean', locale: 'ko_KR' },
  { code: 'ja', tag: 'ja', name: '日本語', english: 'Japanese', locale: 'ja_JP' },
  { code: 'zh', tag: 'zh-Hans', name: '简体中文', english: 'Simplified Chinese', locale: 'zh_CN' },
] as const

export type Lang = (typeof LANGS)[number]['code']

export const langOf = (code: Lang) => LANGS.find((lang) => lang.code === code)!

/** The languages that have a prefix, as the `[lang]` routes list them. */
export const PREFIXED = LANGS.map(({ code }) => code).filter((code) => code !== 'en')

/** A translated page's address (`/`, `/blog`, …) in a language. */
export const inLang = (lang: Lang, path: string) =>
  lang === 'en' ? path : `/${lang}${path === '/' ? '' : path}`

const ORIGIN = 'https://hamur.dev'

/** The `hreflang` links of a page that is translated. */
export const alternates = (path: string) => [
  ...LANGS.map(({ code, tag }) => ({
    rel: 'alternate',
    hreflang: tag,
    href: `${ORIGIN}${inLang(code, path)}`,
  })),
  { key: 'x-default', rel: 'alternate', hreflang: 'x-default', href: `${ORIGIN}${path}` },
]
