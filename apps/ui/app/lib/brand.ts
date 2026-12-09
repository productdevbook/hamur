/**
 * The logo's one source: the mark's geometry (the shell's `Logo`), the wordmark's outlines
 * (`wordmark.generated.ts`) and the two colorings. The logo's context menu, `/brand` and the files
 * of `/brand/` (`scripts/og/brand.ts`, at build time) all draw from here.
 */
import { WORDMARK } from './wordmark.generated'

/** The background a file is made for: `dark` is a light mark for a dark ground, and back. */
export type Ground = 'dark' | 'light'
export type BrandAsset = 'logo' | 'mark'

export const GROUNDS: Record<Ground, { ink: string; fill: string; label: string }> = {
  dark: { ink: '#e6e6e2', fill: '#111111', label: 'For dark backgrounds' },
  light: { ink: '#111111', fill: '#f8f8f6', label: 'For light backgrounds' },
}

/** The dough: its outline and the fold, in a 30 by 22 box. */
export const MARK = {
  width: 30,
  height: 22,
  body: 'M2 19C2 10 7 3 15 3C23 3 28 10 28 19C24 20.3 20 20.8 15 20.8C10 20.8 6 20.3 2 19Z',
  bodyStroke: 1.8,
  fold: 'M7 11C8.6 8.4 11 7 13.6 6.8',
  foldStroke: 1.2,
}

/** The logo as the shell sets it, in its pixels: the mark 19 high, 8 apart from `hamur` at 15px. */
const SET = { markHeight: 19, markBox: 26, gap: 8, fontSize: 15 }
const markScale = SET.markHeight / MARK.height
const textScale = SET.fontSize / WORDMARK.size
const round = (n: number) => Math.round(n * 1000) / 1000

export const LOGO = {
  width: round(SET.markBox + SET.gap + WORDMARK.width * textScale),
  height: SET.markHeight,
}

/** The sizes of the PNG files and of a copied PNG, by their width. */
export const PNG_WIDTH: Record<BrandAsset, number> = { logo: 1024, mark: 512 }

export const BRAND_NAMES: Record<BrandAsset, string> = { logo: 'Logo', mark: 'Mark' }

const box = (asset: BrandAsset) => (asset === 'logo' ? LOGO : MARK)

/** The size of a PNG of `asset` at `width`. */
export function pngSize(asset: BrandAsset, width = PNG_WIDTH[asset]) {
  const { width: w, height: h } = box(asset)
  return { width, height: Math.round((width * h) / w) }
}

function markPaths(ink: string, fill: string) {
  return (
    `<path d="${MARK.body}" fill="${fill}" stroke="${ink}" stroke-width="${MARK.bodyStroke}" stroke-linejoin="round"/>` +
    `<path d="${MARK.fold}" fill="none" stroke="${ink}" stroke-width="${MARK.foldStroke}" stroke-linecap="round"/>`
  )
}

function wordmarkPaths(ink: string) {
  const top = (SET.markHeight - WORDMARK.lineHeight * textScale) / 2
  const baseline = round(top + WORDMARK.ascent * textScale)
  const glyphs = WORDMARK.glyphs
    .map((g) => `<path transform="translate(${g.x} 0)" d="${g.d}"/>`)
    .join('')
  return `<g fill="${ink}" transform="translate(${SET.markBox + SET.gap} ${baseline}) scale(${textScale})">${glyphs}</g>`
}

/**
 * The SVG file of `asset` for a `ground` (or in other colors), no background. `scale` sets its
 * width and height over its own units, the shell's pixels.
 */
export function brandSvg(
  asset: BrandAsset,
  ground: Ground | { ink: string; fill: string },
  scale = 4,
) {
  const { ink, fill } = typeof ground === 'string' ? GROUNDS[ground] : ground
  const { width, height } = box(asset)
  const body =
    asset === 'mark'
      ? markPaths(ink, fill)
      : `<g transform="translate(${round((SET.markBox - MARK.width * markScale) / 2)} 0) scale(${round(markScale)})">${markPaths(ink, fill)}</g>${wordmarkPaths(ink)}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${round(width * scale)}" height="${round(height * scale)}" viewBox="0 0 ${width} ${height}"><title>hamur</title>${body}</svg>\n`
}

/** Where `/brand/` serves a file of the kit. */
export const brandFile = (asset: BrandAsset, ground: Ground, ext: 'svg' | 'png') =>
  `/brand/hamur-${asset}-${ground}.${ext}`

/** The ground under the page now: the site's theme. */
export const pageGround = (): Ground =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'

/** A PNG of `asset` drawn in the browser, with no background. */
export async function brandPng(asset: BrandAsset, ground: Ground): Promise<Blob> {
  const { width, height } = pngSize(asset)
  const image = new Image(width, height)
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(brandSvg(asset, ground))}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No 2D canvas')
  context.drawImage(image, 0, 0, width, height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No PNG'))), 'image/png'),
  )
}

export const copyText = (text: string) => navigator.clipboard.writeText(text)

/**
 * Copies a PNG. The item gets the blob's promise, not the blob: Safari keeps the click's user
 * activation only while `write` is called in the same task.
 */
export function copyPng(asset: BrandAsset, ground: Ground) {
  if (typeof ClipboardItem === 'undefined') return Promise.reject(new Error('No ClipboardItem'))
  return navigator.clipboard.write([new ClipboardItem({ 'image/png': brandPng(asset, ground) })])
}
