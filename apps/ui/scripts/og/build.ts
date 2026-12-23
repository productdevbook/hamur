// Writes the share cards (og:image, 1200 x 630) to <out>: /og.png and /og/home-<lang>.png for the
// home page, /og/changelog.png, /og/benchmarks.png, /og/styled.png for the /ui pages, /og/<id>.png for every docs page
// and /og/blog/<slug>.png for every post (`cards.ts` draws them). `module.ts` runs it when the build has prerendered the pages, so
// the images go out with the deploy and never enter git. Takumi draws them, with no browser.
//   bun scripts/og/build.ts --out <dir> [id ...]
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { COPY, homeImage } from '../../app/home/copies'
import { LANGS } from '../../app/home/lang'
import { postImage } from '../../app/lib/blog'
import { readPost } from '../../app/lib/blog-source'
import { pages } from '../../app/lib/pages'
import { benchmarksCard, changelogCard, docCard, homeCard, postCard, styledCard } from './cards'
import { ROOT, outDir } from './drawing'

const OUT = outDir()

const only = new Set(
  process.argv.slice(2).filter((arg, i, args) => arg !== '--out' && args[i - 1] !== '--out'),
)
const todo = pages.filter((p) => only.size === 0 || only.has(p.id))
mkdirSync(join(OUT, 'og/blog'), { recursive: true })
for (const page of todo) await Bun.write(join(OUT, `og/${page.id}.png`), await docCard(page))
console.log(`og: ${todo.length} cards in ${OUT}`)

// The other cards, on a full run only.
if (only.size === 0) {
  for (const { code } of LANGS)
    await Bun.write(join(OUT, homeImage(code)), await homeCard(code, COPY[code].hero.title))
  await Bun.write(join(OUT, 'og/changelog.png'), await changelogCard())
  await Bun.write(join(OUT, 'og/benchmarks.png'), await benchmarksCard())
  await Bun.write(join(OUT, 'og/styled.png'), await styledCard())
  const blog = join(ROOT, 'content/blog')
  const posts = readdirSync(blog)
    .filter((name) => name.endsWith('.md'))
    .map((name) => readPost(name, readFileSync(join(blog, name), 'utf8')))
  for (const { meta } of posts)
    await Bun.write(join(OUT, postImage(meta.slug)), await postCard(meta))
  console.log(
    `og: ${LANGS.length} home cards, the changelog's, the benchmarks', the styled layer's and ${posts.length} of the blog in ${OUT}`,
  )
}
