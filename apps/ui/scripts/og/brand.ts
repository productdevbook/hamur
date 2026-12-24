// Writes the project's own images to <out>/brand/, in the /components drawing style:
// - readme-{dark,light}.png: the README's hero, a wall of covers beside hamur, the line and the
//   five frameworks (1280 x 640); github.png, the dark one again, for the repository's social
//   preview.
// - layers-{dark,light}.png: the three layers, core, dom and the five adapters.
// - catalog-{dark,light}.png: every docs page's cover, A to Z.
// - hamur-{logo,mark}-{dark,light,yellow}.{svg,png}: the logo kit of /brand (app/lib/brand.ts), the PNGs
//   on no background.
// Runs with build.ts when the build has prerendered the pages (`module.ts`), so the drawings follow the site.
//   bun scripts/og/brand.ts --out <dir>
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { render } from 'takumi-js'
import { anatomy } from '../../app/lib/anatomy.generated'
import { brandSvg, pngSize, type BrandAsset, type Ground } from '../../app/lib/brand'
import { pages } from '../../app/lib/pages'
import { frameworks } from '../../../ui-showcase/src/site'
import { withWeb } from './web'
import { DARK, FONTS, LIGHT, drawingCss, esc, mix, outDir, styled, type Theme } from './drawing'

const OUT = join(outDir(), 'brand')
const W = 1280
const H = 640

/** The wall: a varied set, the familiar ones near the text. */
const WALL = [
  'dialog',
  'select',
  'slider',
  'tabs',
  'combobox',
  'accordion',
  'carousel',
  'calendar',
  'menu',
  'switch',
  'date-range-picker',
  'tooltip',
  'toast',
  'rating',
  'tree',
  'checkbox',
]

function heroCss(t: Theme) {
  return `*{box-sizing:border-box;margin:0}
.b{position:relative;width:${W}px;height:${H}px;background:${t.page};color:${t.fg};font-family:'Inter Variable';overflow:hidden}
.wall{position:absolute;left:676px;top:-46px;width:1010px;display:flex;flex-wrap:wrap;gap:16px}
.tile{position:relative;width:236px;height:156px;border:1px solid ${t.line};border-radius:12px;
background:${t.bg} radial-gradient(circle,${t.dot} 1px,transparent 1.2px) 0 0/14px 14px}
.tile .dw{position:absolute;left:14px;top:22px;width:208px}
.tile .cap{position:absolute;left:12px;bottom:9px;font:10px 'Paper Mono';color:${t.muted2};letter-spacing:.06em;text-transform:uppercase}
.fade{position:absolute;inset:0;background:linear-gradient(to right,${t.page} 0%,${t.page} 52%,${mix(t.page, 0, 'transparent')} 78%)}
.fadeb{position:absolute;left:0;right:0;bottom:0;height:120px;background:linear-gradient(to top,${t.page} 0%,${mix(t.page, 0, 'transparent')} 100%)}
.text{position:absolute;left:80px;top:0;bottom:0;width:620px;display:flex;flex-direction:column;justify-content:center}
.logo{font:500 30px 'Paper Mono';letter-spacing:-.01em;margin-bottom:18px}
.eye{font:500 15px 'Paper Mono';color:${t.muted2};letter-spacing:.12em;text-transform:uppercase}
h1{font-size:68px;font-weight:650;letter-spacing:-.045em;line-height:1.02;margin:22px 0 24px}
p{font-size:24px;line-height:1.4;color:${t.muted};width:540px}
.fws{display:flex;gap:8px;margin-top:40px}
.chip{display:flex;align-items:center;gap:8px;height:40px;padding:0 13px;border-radius:20px;font-size:17px;font-weight:550}
.chip i{width:9px;height:9px;border-radius:50%}`
}

function image(t: Theme, eyebrow: string) {
  const drawing = drawingCss(t)
  const tiles = WALL.filter((id) => anatomy[id])
    .map((id) => {
      const label = pages.find((p) => p.id === id)?.label ?? id
      return `<div class="tile">${styled(anatomy[id].cover, drawing)}<span class="cap">fig. ${esc(label)}</span></div>`
    })
    .join('')
  const chips = withWeb(frameworks)
    .map(
      (f) =>
        `<div class="chip" style="background:${mix(f.color, 14, t.page)};border:1px solid ${mix(f.color, 45, t.page)}"><i style="background:${f.color}"></i>${esc(f.label)}</div>`,
    )
    .join('')
  return `<div class="b"><div class="wall">${tiles}</div><div class="fade"></div><div class="fadeb"></div>
<div class="text"><div class="logo">hamur</div><div class="eye">${eyebrow}</div>
<h1>One component set.<br/>Five frameworks and the Web.</h1>
<p>Focus, keyboard, ARIA and state, written once below the framework. No styles. Your rules.</p>
<div class="fws">${chips}</div></div></div>`
}

/** A drawing sheet's look: the dot grid on the theme's surface. */
const sheet = (t: Theme, step = 14) =>
  `border:1px solid ${t.line};background:${t.bg} radial-gradient(circle,${t.dot} 1px,transparent 1.2px) 0 0/${step}px ${step}px`

/** The three layers, drawn as an elevation: the five adapters on dom on core. */
function layers(t: Theme) {
  const css = `*{box-sizing:border-box;margin:0}
.b{position:relative;width:${W}px;height:520px;background:${t.page};color:${t.fg};font-family:'Inter Variable';padding:40px}
.s{position:relative;width:1200px;height:440px;border-radius:14px;${sheet(t, 16)}}
.lab{position:absolute;left:28px;font:500 12px 'Paper Mono';letter-spacing:.1em;text-transform:uppercase;color:${t.muted2}}
.row{position:absolute;left:150px;width:760px;display:flex;gap:14px}
.box{flex:1;height:70px;border-radius:10px;border:1.5px solid ${t.fg2};background:${t.bg};display:flex;align-items:center;justify-content:center;gap:10px;font-size:21px;font-weight:600}
.box i{width:10px;height:10px;border-radius:50%}
.wide{position:absolute;left:150px;width:760px;height:70px;border-radius:10px;border:1.5px solid ${t.fg2};display:flex;align-items:center;padding:0 24px;gap:16px}
.wide b{font:600 22px 'Paper Mono'}
.wide span{font-size:17px;color:${t.muted}}
.core{background:${t.fg};border-color:${t.fg};color:${t.page}}
.core span{color:${mix(t.page, 70, t.fg)}}
.dom{background:${t.bg}}
.v{position:absolute;width:0;border-left:1.5px dashed ${t.muted2}}
.note{position:absolute;left:950px;width:220px;font-size:15px;line-height:1.4;color:${t.muted}}
.note b{display:block;font:500 11px 'Paper Mono';letter-spacing:.1em;text-transform:uppercase;color:${t.muted2};margin-bottom:4px}
.tick{position:absolute;left:926px;width:16px;border-top:1px solid ${t.muted2}}
.cap{position:absolute;left:28px;right:28px;bottom:18px;display:flex;justify-content:space-between;font:12px 'Paper Mono';letter-spacing:.08em;text-transform:uppercase;color:${t.muted2}}
.cap:before{content:'';position:absolute;left:0;right:0;top:-12px;border-top:1px dashed ${t.line}}`
  const boxes = frameworks
    .map((f) => `<div class="box"><i style="background:${f.color}"></i>${esc(f.label)}</div>`)
    .join('')
  const drops = [0, 1, 2, 3, 4]
    .map(
      (i) => `<div class="v" style="left:${150 + 76 + i * 154.4}px;top:118px;height:30px"></div>`,
    )
    .join('')
  const html = `<div class="b"><div class="s">
<div class="lab" style="top:70px">Adapters</div><div class="row" style="top:48px">${boxes}</div>${drops}
<div class="lab" style="top:170px">Browser</div><div class="wide dom" style="top:148px"><b>@hamur/ui-dom</b><span>focus · keyboard · pointer · positioning · ARIA</span></div>
<div class="v" style="left:530px;top:218px;height:30px"></div>
<div class="lab" style="top:270px">Logic</div><div class="wide core" style="top:248px"><b>@hamur/ui-core</b><span>state and logic · no framework, no DOM</span></div>
<div class="tick" style="top:83px"></div><div class="note" style="top:62px"><b>thin</b>Components, props and events in your framework.</div>
<div class="tick" style="top:183px"></div><div class="note" style="top:162px"><b>written once</b>The browser work, the same for all five.</div>
<div class="tick" style="top:283px"></div><div class="note" style="top:262px"><b>written once</b>The behavior, tested against upstream.</div>
<div class="cap"><span>hamur · fig. 02 · three layers, one behavior</span><span>1 core · ${frameworks.length} adapters</span></div>
</div></div>`
  return { html, css, height: 520 }
}

/** Every docs page's cover on its own sheet, A to Z. */
function catalog(t: Theme) {
  const COLS = 6
  const rows = Math.ceil(pages.length / COLS)
  const height = 40 + 44 + rows * 142 + 40
  const drawing = drawingCss(t)
  const css = `*{box-sizing:border-box;margin:0}
.b{width:${W}px;height:${height}px;background:${t.page};padding:40px;font-family:'Inter Variable'}
.head{display:flex;justify-content:space-between;height:44px;font:500 13px 'Paper Mono';letter-spacing:.1em;text-transform:uppercase;color:${t.muted2}}
.g{display:flex;flex-wrap:wrap;gap:12px}
.t{position:relative;width:190px;height:130px;border-radius:10px;${sheet(t, 12)}}
.t .dw{position:absolute;left:10px;top:14px;width:170px}
.t span{position:absolute;left:10px;bottom:8px;font:500 13px 'Inter Variable';color:${t.fg2}}`
  const tiles = pages
    .map(
      (p) =>
        `<div class="t">${anatomy[p.id] ? styled(anatomy[p.id].cover, drawing) : ''}<span>${esc(p.label)}</span></div>`,
    )
    .join('')
  const html = `<div class="b"><div class="head"><span>hamur · fig. 04 · the catalog</span><span>A to Z</span></div><div class="g">${tiles}</div></div>`
  return { html, css, height }
}

mkdirSync(OUT, { recursive: true })
// No count anywhere: the owner keeps the images free of a number that keeps changing.
const draw = (t: Theme) =>
  render(image(t, 'Headless components'), { width: W, height: H, css: heroCss(t), fonts: FONTS })
writeFileSync(join(OUT, 'readme-dark.png'), await draw(DARK))
writeFileSync(join(OUT, 'readme-light.png'), await draw(LIGHT))
writeFileSync(join(OUT, 'github.png'), await draw(DARK))
for (const [name, t] of [
  ['dark', DARK],
  ['light', LIGHT],
] as const) {
  for (const [part, make] of [
    ['layers', layers],
    ['catalog', catalog],
  ] as const) {
    const figure = make(t)
    writeFileSync(
      join(OUT, `${part}-${name}.png`),
      await render(figure.html, {
        width: W,
        height: figure.height,
        css: figure.css,
        fonts: FONTS,
      }),
    )
  }
}
for (const asset of ['logo', 'mark'] as BrandAsset[]) {
  for (const ground of ['dark', 'light', 'yellow'] as Ground[]) {
    const name = `hamur-${asset}-${ground}`
    const svg = brandSvg(asset, ground)
    const { width, height } = pngSize(asset)
    writeFileSync(join(OUT, `${name}.svg`), svg)
    writeFileSync(
      join(OUT, `${name}.png`),
      await render(
        svg.replace(/width="[\d.]+" height="[\d.]+"/, `width="${width}" height="${height}"`),
        {
          width,
          height,
        },
      ),
    )
  }
}
console.log(
  `brand: readme, layers and catalog (dark and light), github.png and the logo kit in ${OUT}`,
)
