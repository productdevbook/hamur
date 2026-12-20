// Writes the share cards (og:image, 1200 x 630) to <out>: /og.png and /og/home-<lang>.png for the
// home page, /og/changelog.png, /og/benchmarks.png, /og/<id>.png for every docs page and /og/blog/<slug>.png for every
// post (`bakery.ts` draws them). `module.ts` runs it when the build has prerendered the pages, so
// the images go out with the deploy and never enter git. Takumi draws them, with no browser.
//   bun scripts/og/build.ts --out <dir> [id ...]
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { COPY, homeImage } from '../../app/home/copies'
import { LANGS } from '../../app/home/lang'
import { anatomy } from '../../app/lib/anatomy.generated'
import { postImage } from '../../app/lib/blog'
import { readPost } from '../../app/lib/blog-source'
import { pages } from '../../app/lib/pages'
import { benchmarksCard, changelogCard, docCard, homeCard, postCard } from './bakery'
import { ROOT, outDir } from './drawing'

const OUT = outDir()

const only = new Set(process.argv.slice(2).filter((arg, i, args) => arg !== '--out' && args[i - 1] !== '--out'))
const todo = pages.filter((p) => only.size === 0 || only.has(p.id))
const bare = todo.filter((p) => !anatomy[p.id]).map((p) => p.id)
if (bare.length > 0) {
  throw new Error(
    `og: no cover for ${bare.join(', ')}. Their share cards would show an empty slip. ` +
      'Draw the cover and sheet in scripts/anatomy/sheets.mjs, list them in ' +
      'scripts/anatomy/build.mjs and run `node scripts/anatomy/build.mjs`.',
  )
}
mkdirSync(join(OUT, 'og/blog'), { recursive: true })
for (const page of todo) await Bun.write(join(OUT, `og/${page.id}.png`), await docCard(page))
console.log(`og: ${todo.length} cards in ${OUT}`)

// The other cards, on a full run only.
if (only.size === 0) {
  for (const { code } of LANGS)
    await Bun.write(join(OUT, homeImage(code)), await homeCard(code, COPY[code].hero.title))
  await Bun.write(join(OUT, 'og/changelog.png'), await changelogCard())
  await Bun.write(join(OUT, 'og/benchmarks.png'), await benchmarksCard())
  const blog = join(ROOT, 'content/blog')
  const posts = readdirSync(blog)
    .filter((name) => name.endsWith('.md'))
    .map((name) => readPost(name, readFileSync(join(blog, name), 'utf8')))
  for (const { meta, body } of posts) {
    const sections = body.replace(/^`{3,}[\s\S]*?^`{3,}\s*$/gm, '').match(/^## /gm)?.length ?? 0
    await Bun.write(join(OUT, postImage(meta.slug)), await postCard(meta, sections))
  }
  console.log(`og: ${LANGS.length} home cards, the changelog's, the benchmarks' and ${posts.length} of the blog in ${OUT}`)
}
