/**
 * The display face of the bakery's titles in Korean, Japanese and Chinese, cut to the characters those
 * titles hold: `apps/ui/app/assets/display-<lang>.woff2`. Run it after a title of `copy.<lang>.ts`
 * changes; a character that is missing falls back to the reader's own font.
 *
 *   bun scripts/ui/docs/display-fonts.ts
 */
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Copy } from '../../../apps/ui/app/home/copy.ts'
import { ja } from '../../../apps/ui/app/home/copy.ja.ts'
import { ko } from '../../../apps/ui/app/home/copy.ko.ts'
import { zh } from '../../../apps/ui/app/home/copy.zh.ts'

const OUT = resolve(import.meta.dirname, '../../../apps/ui/app/assets')
const FACES: [Copy, family: string][] = [
  [ko, 'Noto Sans KR'],
  [ja, 'M PLUS Rounded 1c'],
  [zh, 'Noto Sans SC'],
]
// Google answers with woff2 only to a browser that reads it.
const BROWSER =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('')

const titles = (t: Copy) => [
  t.hero.title,
  ...t.stations.map(([title]) => title),
  ...t.scenes.news,
  t.cut.title,
  t.cut.crust,
  t.cut.crumb,
  t.label.title,
  t.two.title,
  t.shelf.title,
  t.fresh.title,
  t.move.title,
  t.sponsors.title,
  t.ask.title,
  t.changelog.title,
  t.benchmarks.title,
  ...Object.values(t.benchmarks.metrics).map(([title]) => title),
  t.benchmarks.time[0],
  t.benchmarks.past[0],
  t.benchmarks.how.title,
  t.benchmarks.bake[0],
  t.blog.title,
  t.blog.left,
  t.blog.last,
  t.blog.eaten,
  t.blog.end,
  ...Object.values(t.blog.posts).map(([title]) => title),
]

for (const [t, family] of FACES) {
  const text = [...new Set(ASCII + titles(t).join(''))].filter((c) => c !== '\n').toSorted().join('')
  const url = `https://fonts.googleapis.com/css2?family=${family.replaceAll(' ', '+')}:wght@900&text=${encodeURIComponent(text)}`
  const css = await (await fetch(url, { headers: { 'user-agent': BROWSER } })).text()
  const sources = [...css.matchAll(/url\(([^)]+)\) format\('woff2'\)/g)]
  if (sources.length !== 1) throw new Error(`${family}: ${sources.length} woff2 files in the answer\n${css}`)
  const font = await (await fetch(sources[0][1])).arrayBuffer()
  writeFileSync(resolve(OUT, `display-${t.lang}.woff2`), new Uint8Array(font))
  console.log(`${t.lang}: ${[...text].length} characters of ${family}, ${Math.round(font.byteLength / 1024)} kB`)
}
