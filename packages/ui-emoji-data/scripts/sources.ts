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
  parent?: string
}

const CLDR = 'https://raw.githubusercontent.com/unicode-org/cldr/release-49/common'

export const EMOJI_TEST: Source = {
  url: 'https://unicode.org/Public/18.0.0/emoji/emoji-test.txt',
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

const VARIANTS: LocaleSource[] = [
  { id: 'en-GB', file: 'en_GB', parent: 'en' },
  { id: 'es-419', file: 'es_419', parent: 'es' },
  { id: 'fr-CA', file: 'fr_CA', parent: 'fr' },
  { id: 'pt-PT', file: 'pt_PT', parent: 'pt' },
  { id: 'zh-Hant', file: 'zh_Hant' },
  { id: 'zh-Hant-HK', file: 'zh_Hant_HK', parent: 'zh-Hant' },
  { id: 'sr-Latn', file: 'sr_Latn' },
  { id: 'yue-Hans', file: 'yue_Hans' },
  { id: 'hi-Latn', file: 'hi_Latn' },
  { id: 'pa-Arab', file: 'pa_Arab' },
  { id: 'kk-Arab', file: 'kk_Arab' },
  { id: 'ff-Adlm', file: 'ff_Adlm' },
]

export const LOCALES: LocaleSource[] = [
  ...LANGUAGES.map((id): LocaleSource => (id === 'nn' ? { id, file: id, parent: 'no' } : { id, file: id })),
  ...VARIANTS,
]

type Kind = 'annotations' | 'annotationsDerived'

export function cldrSource(kind: Kind, file: string): Source | undefined {
  const sha256 = (pins as Record<string, string>)[`${kind}/${file}`]
  return sha256 ? { url: `${CLDR}/${kind}/${file}.xml`, sha256 } : undefined
}
