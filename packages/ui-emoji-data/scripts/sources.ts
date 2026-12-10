export const EMOJI_VERSION = 18

export const LOCALES = ['en', 'de', 'es', 'fr', 'ja', 'pt', 'tr', 'zh'] as const

export interface Source {
  url: string
  sha256: string
}

const CLDR = 'https://raw.githubusercontent.com/unicode-org/cldr/release-49/common'

export const EMOJI_TEST: Source = {
  url: 'https://unicode.org/Public/18.0.0/emoji/emoji-test.txt',
  sha256: '8f3735cda1f92a779d78af67cf86066bb1f07143dc22f2ac29394d9bc57ab21a',
}

type Kind = 'annotations' | 'annotationsDerived'

const CLDR_SHA256: Record<Kind, Record<(typeof LOCALES)[number], string>> = {
  annotations: {
    en: '14d0e9bb5003c085250df4ac7bd7ba1e26d92e74174d7a3a2f42dc16e07fb155',
    de: 'af724a245fc334274db3f6c0b15189d54d1fb339bc60599407baab6079925b88',
    es: 'af090fb0b18517b5692a710e74ff52dcbffe1c18ff5de54e35d8e5f3ba97edd7',
    fr: '0260cb3610c3c3a0aea24093f679f18e8e8f4bb42c8093aac7608ebbde70a6d5',
    ja: '74b6889ca7ad882b547e388a1e36a576ab4bdf00d12f59381eea286be44b15d3',
    pt: 'aa680b9ef75ac15843cb39cada6b7fd7f0bb1a8084bd237252bbc79fe1a8a336',
    tr: '903d227cefd905301157fe2f3fac20db905b173ce254586d727d5efee4570909',
    zh: '820de5034133077d2baa31464de0c91e748ae3c659880c2918bf6a55e560a282',
  },
  annotationsDerived: {
    en: 'a4a6c1a4c341d94179cb116623c5f44c47400a5bc55da483423ef7430ecf622e',
    de: 'd2b2d279c353cd2b0e29c908339b5536e665436c3fe362e38554ee3a2d15f7d8',
    es: 'f436e202a35e123c53afce849662bb6ac8b14bc4225a378394cc00502c5c4aa8',
    fr: '68162c5d006c308b1ed99c6dfc8cdebe611e55ccd0addddfe375dce2510d0fcc',
    ja: '9e0c15fb0eeae7c7dd088cd082bcf55580a156a0e6b569f2ebc251b7b06c628f',
    pt: '253bfeefb239a8b92d6987abc2c9ea29b254123679e30b98a4045dedd7e47ab0',
    tr: 'a85c756e6736963d17e4a3c63ee90378ec6f565be712155174571601c75c7f13',
    zh: '4fff4592df54051e4b8ebe49f17e3b6bd9c951303f99abeb989446b80ef64a1f',
  },
}

export function cldrSource(kind: Kind, locale: (typeof LOCALES)[number]): Source {
  return { url: `${CLDR}/${kind}/${locale}.xml`, sha256: CLDR_SHA256[kind][locale] }
}
