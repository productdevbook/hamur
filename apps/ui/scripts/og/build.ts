// Writes the share card (og:image, 1200 x 630) of every docs page to <out>/og/<id>.png:
// the hamur logo, the page's /components cover on a drawing sheet, its group, name and blurb, and
// the five frameworks. Every blog post gets one too, at <out>/og/blog/<slug>.png: the logo,
// the date and reading time, the title and description. `module.ts` runs it when the build has
// prerendered the pages, so the images go out with the deploy and never enter git. Takumi draws
// them, with no browser.
//   bun scripts/og/build.ts --out <dir> [id ...]
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { render } from 'takumi-js'
import { anatomy } from '../../app/lib/anatomy.generated'
import { longDate, readingTime, type PostMeta } from '../../app/lib/blog'
import { readPost } from '../../app/lib/blog-source'
import { pages, type DocPage } from '../../app/lib/pages'
import { frameworks } from '../../../ui-showcase/src/site'
import { hasWeb, withWeb } from './web'
import { DARK, FONTS, ROOT, drawingCss, esc, outDir, styled } from './drawing'

const OUT = join(outDir(), 'og')
const DRAWING_CSS = drawingCss(DARK)
const cover = (svg: string) => styled(svg, DRAWING_CSS)

const LOGO =
  '<svg class="mark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 22"><path d="M2 19C2 10 7 3 15 3C23 3 28 10 28 19C24 20.3 20 20.8 15 20.8C10 20.8 6 20.3 2 19Z" fill="#0c0c0c" stroke="#ececea" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 11C8.6 8.4 11 7 13.6 6.8" fill="none" stroke="#ececea" stroke-width="1.2" stroke-linecap="round"/></svg>'

const CSS = `:root{--bg:#121212;--fg:#ececea;--fg2:#d4d4d0;--muted:#a3a3a0;--muted2:#8a8a87;--subtle:#121212;
--line-strong:#3a3a38;--accent:#ececea;--font-mono:'Paper Mono',monospace;--font-sans:'Inter Variable',sans-serif}
*{box-sizing:border-box;margin:0}
.og{position:relative;width:1200px;height:630px;background:#0c0c0c;color:#ececea;font-family:'Inter Variable';padding:64px 72px;display:grid;grid-template-rows:1fr auto}
.sheet{position:absolute;right:72px;top:122px;width:540px;height:330px;border:1px solid #2a2a28;border-radius:14px;
background:#121212 radial-gradient(circle,#2c2c2a 1px,transparent 1.2px) 0 0/18px 18px}
.sheet .dw{position:absolute;left:30px;right:30px;top:72px;width:480px}
.sheet .cap{position:absolute;left:20px;bottom:16px;right:20px;display:flex;justify-content:space-between;
font:13px var(--font-mono);color:var(--muted2);letter-spacing:.06em;text-transform:uppercase}
.sheet .cap:before{content:'';position:absolute;left:0;right:0;top:-12px;border-top:1px dashed #2e2e2c}
.logo{position:absolute;left:72px;top:56px;display:flex;align-items:center;gap:12px;font:500 28px var(--font-mono);letter-spacing:-.01em}
.mark{width:41px;height:30px}
.text{align-self:center;width:470px}
.grp{font:500 16px var(--font-mono);color:var(--muted2);text-transform:uppercase;letter-spacing:.12em}
h1{font-size:92px;font-weight:650;letter-spacing:-.045em;line-height:1;margin:18px 0 22px}
h1.long{font-size:68px}
p{font-size:25px;line-height:1.35;color:var(--muted);letter-spacing:-.005em}
.fws{display:flex;align-items:center;gap:10px}
.lead{font:500 15px var(--font-mono);color:var(--muted2);letter-spacing:.08em;text-transform:uppercase;margin-right:8px}
.chip{display:flex;align-items:center;gap:9px;height:40px;padding:0 16px;border-radius:20px;font-size:19px;font-weight:550;
border:1px solid color-mix(in oklab,var(--c) 45%,#0c0c0c);background:color-mix(in oklab,var(--c) 14%,#0c0c0c)}
.chip i{width:9px;height:9px;border-radius:50%;background:var(--c)}
.brand{margin-left:auto;font:500 26px var(--font-mono);color:var(--fg);letter-spacing:-.01em}
.post{align-self:center;width:1000px}
.post h1{font-size:72px;line-height:1.04;margin:22px 0 24px}
.post h1.long{font-size:58px}
.post p{font-size:27px;width:900px}
`

function card(page: DocPage) {
  const web = hasWeb(page.file)
  const chips = (web ? withWeb(frameworks) : frameworks)
    .map((f) => `<div class="chip" style="--c:${f.color}"><i></i>${esc(f.label)}</div>`)
    .join('')
  return `<div class="og">
<div class="logo">${LOGO}<span>hamur</span></div>
<div class="text"><div class="grp">${esc(page.group)}</div>
<h1${page.label.length > 10 ? ' class="long"' : ''}>${esc(page.label)}</h1>
${page.blurb ? `<p>${esc(page.blurb)}</p>` : ''}</div>
<div class="fws"><span class="lead">Works in</span>${chips}<span class="brand">hamur.dev</span></div>
<div class="sheet">${cover(anatomy[page.id]?.cover ?? '')}<div class="cap"><span>fig. ${esc(page.label)}</span><span>1 core · ${frameworks.length + (web ? 1 : 0)} adapters</span></div></div>
</div>`
}

function chips() {
  return withWeb(frameworks)
    .map((f) => `<div class="chip" style="--c:${f.color}"><i></i>${esc(f.label)}</div>`)
    .join('')
}

/** A blog post's card: the blog's line, the title and the description, on the docs cards' frame. */
function postCard(post: PostMeta) {
  return `<div class="og">
<div class="logo">${LOGO}<span>hamur</span></div>
<div class="post"><div class="grp">Blog · ${esc(longDate(post.date))} · ${esc(readingTime(post.minutes))}</div>
<h1${post.title.length > 48 ? ' class="long"' : ''}>${esc(post.title)}</h1>
<p>${esc(post.description)}</p></div>
<div class="fws"><span class="lead">Works in</span>${chips()}<span class="brand">hamur.dev</span></div>
</div>`
}

const only = new Set(process.argv.slice(2).filter((arg, i, args) => arg !== '--out' && args[i - 1] !== '--out'))
const todo = pages.filter((p) => only.size === 0 || only.has(p.id))
const bare = todo.filter((p) => !anatomy[p.id]).map((p) => p.id)
if (bare.length > 0) {
  throw new Error(
    `og: no cover for ${bare.join(', ')}. Their share cards would show an empty sheet. ` +
      'Draw the cover and sheet in scripts/anatomy/sheets.mjs, list them in ' +
      'scripts/anatomy/build.mjs and run `node scripts/anatomy/build.mjs`.',
  )
}
mkdirSync(OUT, { recursive: true })
for (const page of todo) {
  const png = await render(card(page), { width: 1200, height: 630, css: CSS, fonts: FONTS })
  writeFileSync(join(OUT, `${page.id}.png`), png)
}
console.log(`og: ${todo.length} cards in ${OUT}`)

// The blog's cards, on a full run only.
if (only.size === 0) {
  const blog = join(ROOT, 'content/blog')
  const posts = readdirSync(blog)
    .filter((name) => name.endsWith('.md'))
    .map((name) => readPost(name, readFileSync(join(blog, name), 'utf8')).meta)
  mkdirSync(join(OUT, 'blog'), { recursive: true })
  for (const post of posts) {
    const png = await render(postCard(post), { width: 1200, height: 630, css: CSS, fonts: FONTS })
    writeFileSync(join(OUT, 'blog', `${post.slug}.png`), png)
  }
  console.log(`og: ${posts.length} blog cards in ${join(OUT, 'blog')}`)
}
