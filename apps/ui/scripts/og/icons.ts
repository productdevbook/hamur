// Writes the sites' icons from the mark of app/lib/brand.ts. Run it again when the mark changes:
//   bun scripts/og/icons.ts
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { render } from 'takumi-js'
import { appIconSvg, faviconSvg } from '../../app/lib/brand'
import { ROOT } from './drawing'

const OUT = join(ROOT, 'public')
const svg = faviconSvg()
writeFileSync(join(OUT, 'favicon.svg'), svg)
writeFileSync(join(ROOT, '../web/public/favicon.svg'), svg)

const png = async (name: string, source: string, size: number) =>
  writeFileSync(join(OUT, name), await render(source, { width: size, height: size }))
await png('favicon-32.png', svg.replace('<svg ', '<svg width="32" height="32" '), 32)
await png('apple-touch-icon.png', appIconSvg(180), 180)
await png('icon-192.png', appIconSvg(192), 192)
await png('icon-512.png', appIconSvg(512), 512)
console.log(`icons: favicon.svg of both sites, and four PNGs in ${OUT}`)
