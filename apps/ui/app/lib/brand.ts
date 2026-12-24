/**
 * The logo's one source: the mark's geometry (the shell's `Logo`), the wordmark's outlines
 * (`wordmark.generated.ts`) and the colorings. The logo's context menu, `/brand`, the files of
 * `/brand/` (`scripts/og/brand.ts`, at build time), the icons in `public/` (`scripts/og/icons.ts`)
 * and the other sites of hamur all draw from here.
 */
import { WORDMARK } from './wordmark.generated'

/** The background a file is made for: `dark` has a light name for a dark ground, and back. */
export type Ground = 'dark' | 'light' | 'yellow'
export type BrandAsset = 'logo' | 'mark'

/** The key's three colors: its top, its side and the edge under it. */
export interface KeyColors {
  top: string
  side: string
  edge: string
}

export const KEYS: Record<'yellow' | 'white', KeyColors> = {
  yellow: { top: '#ffcb3d', side: '#a37a12', edge: '#0c0e12' },
  white: { top: '#f7f8fb', side: '#aab2c2', edge: '#16181d' },
}
export const DOME = '#16181d'

/** The name's color, the key and the background itself, for each background. */
export const GROUNDS: Record<
  Ground,
  { ink: string; key: KeyColors; background: string; label: string }
> = {
  dark: {
    ink: '#e6e6e2',
    key: KEYS.yellow,
    background: '#111111',
    label: 'For dark backgrounds',
  },
  light: {
    ink: '#111111',
    key: KEYS.yellow,
    background: '#e6e6e2',
    label: 'For light backgrounds',
  },
  yellow: {
    ink: '#111111',
    key: KEYS.white,
    background: '#ffcb3d',
    label: 'For yellow backgrounds',
  },
}

/** The mark: a dome of dough on a keyboard key, in a 26.4 by 28.2 box. */
export const MARK = {
  width: 26.4,
  height: 28.2,
  dome: 'M4.18 17.39C4.18 10.01 7.87 5.09 13.2 5.09C18.53 5.09 22.22 10.01 22.22 17.39C19.43 18.38 16.48 18.71 13.2 18.71C9.92 18.71 6.97 18.38 4.18 17.39Z',
}

/** The logo as the shell sets it, in its pixels: the mark 19 high, 8 apart from `hamur` at 15px. */
const SET = { markHeight: 19, gap: 8, fontSize: 15 }
const round = (n: number) => Math.round(n * 1000) / 1000
const markScale = SET.markHeight / MARK.height
const textScale = SET.fontSize / WORDMARK.size
const nameLeft = round(MARK.width * markScale + SET.gap)

export const LOGO = {
  width: round(nameLeft + WORDMARK.width * textScale),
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

/** The mark's shapes, for an `<svg>` whose units are those of `MARK`. */
export const markShapes = ({ top, side, edge } = KEYS.yellow) =>
  `<rect y="1" width="26.4" height="27.2" rx="5.4" fill="${edge}"/>` +
  `<rect width="26.4" height="26.8" rx="5.4" fill="${side}"/>` +
  `<rect x="1.4" y=".8" width="23.6" height="22.2" rx="4.2" fill="${top}"/>` +
  `<path d="${MARK.dome}" fill="${DOME}"/>`

function wordmarkPaths(ink: string) {
  const top = (SET.markHeight - WORDMARK.lineHeight * textScale) / 2
  const baseline = round(top + WORDMARK.ascent * textScale)
  const glyphs = WORDMARK.glyphs
    .map((g) => `<path transform="translate(${g.x} 0)" d="${g.d}"/>`)
    .join('')
  return `<g fill="${ink}" transform="translate(${nameLeft} ${baseline}) scale(${textScale})">${glyphs}</g>`
}

/**
 * The SVG file of `asset` for a `ground` (or with the name in another color), no background.
 * `scale` sets its width and height over its own units, the shell's pixels.
 */
export function brandSvg(
  asset: BrandAsset,
  ground: Ground | { ink: string; key?: KeyColors },
  scale = 4,
) {
  const { ink, key } = typeof ground === 'string' ? GROUNDS[ground] : ground
  const { width, height } = box(asset)
  const body =
    asset === 'mark'
      ? markShapes(key)
      : `<g transform="scale(${round(markScale)})">${markShapes(key)}</g>${wordmarkPaths(ink)}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${round(width * scale)}" height="${round(height * scale)}" viewBox="0 0 ${width} ${height}"><title>hamur</title>${body}</svg>\n`
}

/** A browser's icon: the mark in a square, no background. */
export const faviconSvg = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-.9 0 28.2 28.2">${markShapes()}</svg>\n`

/** The background of an icon that a system puts among its own. */
export const ICON_BACKGROUND = '#23272f'

/** A home screen's icon: the mark on a dark square, `size` pixels wide. */
export const appIconSvg = (size: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-4.2 -3.4 34.8 34.8"><rect x="-4.2" y="-3.4" width="34.8" height="34.8" fill="${ICON_BACKGROUND}"/>${markShapes()}</svg>`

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
