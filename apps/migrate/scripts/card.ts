import { render } from "takumi-js"
import { brandSvg } from "../../ui/app/lib/brand.ts"
import { FRAMEWORKS } from "../data/frameworks.ts"

const WIDTH = 1200
const HEIGHT = 630
const INK = "#17181c"
const LIME = "#cbe457"

const file = (name: string) => Bun.file(Bun.resolveSync(name, import.meta.dirname)).bytes()
const fonts = [
  { name: "Onest", data: await file("@fontsource-variable/onest/files/onest-latin-wght-normal.woff2") },
  {
    name: "JetBrains Mono",
    data: await file("@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2"),
  },
]

const css = `*{box-sizing:border-box;margin:0}
.card{position:relative;width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;background:${LIME};color:${INK};font-family:Onest}
.logo{position:absolute;left:64px;top:52px}
.title{position:absolute;left:64px;top:128px;width:1072px;height:290px;display:flex;align-items:center;font-size:104px;font-weight:700;line-height:1;letter-spacing:-.035em}
.address{position:absolute;right:64px;top:54px;font:500 26px 'JetBrains Mono'}
.case{position:absolute;left:64px;right:64px;top:442px;height:220px;padding:24px;border-radius:22px;background:${INK};display:flex;gap:6px}
.key{width:65px;height:76px;padding-bottom:10px;border-radius:12px;background:#bcc3d0;display:flex}
.key div{flex:1;margin:4px 6px 0;border-radius:9px;background:#fff;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:600}
.lit{background:#92a441}.lit div{background:${LIME}}`

const escaped = (text: string) => text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)

/** A page's share card, 1200 by 630: its title on the wall, and the keys with the one that picks it lit. */
export const drawCard = (title: string, path: string): Promise<Uint8Array> => {
  const keys = FRAMEWORKS.map(
    ({ id, key }) => `<div class="key${path === `/${id}` ? " lit" : ""}"><div>${key}</div></div>`,
  ).join("")
  return render(
    `<div class="card"><div class="logo">${brandSvg("logo", { ink: INK, fill: "none" }, 2.4)}</div><div class="address">migrate.hamur.dev${path}</div><div class="title">${escaped(title)}</div><div class="case">${keys}</div></div>`,
    { width: WIDTH, height: HEIGHT, css, fonts },
  )
}
