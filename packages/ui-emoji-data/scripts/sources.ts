import pins from './cldr-pins.json'

export const EMOJI_VERSION = 18

export const MAX_FALLBACK_SHARE = 0.9

export interface Source {
  url: string
  sha256: string
}

export interface LocaleSource {
  id: string
  file: string
}

const CLDR = 'https://raw.githubusercontent.com/unicode-org/cldr/release-49/common'

export const EMOJI_TEST: Source = {
  url: 'https://raw.githubusercontent.com/unicode-org/unicodetools/7c451e2cfe2c85990dc0f4cb3396de05e2aa599d/unicodetools/data/emoji/18.0/emoji-test.txt',
  sha256: '8f3735cda1f92a779d78af67cf86066bb1f07143dc22f2ac29394d9bc57ab21a',
}

const LANGUAGES = `
af ak am ar as ast az ba be bew bg blo bn br bs ca ccp chr cs cv cy da de dsb el en es et eu fa fi fil fo fr
frr ga gd gl gu ha he hi hr hsb hu hy ia id ig is it ja jv ka kaa kab kk kl km kn ko kok ku ky lb lij lo lt lv
mi mk ml mn mr ms mt my ne nl nn no nso oc om or pa pcm pl ps pt qu quc rhg rm ro ru rw sat sc sd shn si sk sl
so sq sr sv sw ta te tg th ti tk tn to tr ug uk ur uz vi wo xh yo yue zh zu
`
  .trim()
  .split(/\s+/)

const VARIANTS = [
  'en-GB',
  'es-419',
  'fr-CA',
  'pt-PT',
  'zh-Hant',
  'zh-Hant-HK',
  'sr-Latn',
  'yue-Hans',
  'hi-Latn',
  'pa-Arab',
  'kk-Arab',
  'ff-Adlm',
]

export const LOCALES: LocaleSource[] = [...LANGUAGES, ...VARIANTS].map((id) => ({ id, file: id.replaceAll('-', '_') }))

export type Kind = 'annotations' | 'annotationsDerived' | 'main' | 'supplemental'

export function cldrSource(kind: Kind, file: string): Source | undefined {
  const sha256 = (pins as Record<string, string>)[`${kind}/${file}`]
  return sha256 ? { url: `${CLDR}/${kind}/${file}.xml`, sha256 } : undefined
}
