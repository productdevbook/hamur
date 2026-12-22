/** The words of every language. Only the server and the build's scripts import it. */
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
import type { Copy } from './copy'
import type { Lang } from './lang'

export const COPY: Record<Lang, Copy> = { de, en, es, fr, ja, ko, pt, ru, tr, zh }

/** The home page's share card, which `scripts/og/build.ts` draws at build time. */
export const homeImage = (lang: Lang) => (lang === 'en' ? '/og.png' : `/og/home-${lang}.png`)
