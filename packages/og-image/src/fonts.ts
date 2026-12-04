/** The font data a render carries; plain strings, so the server bundle and the build share it. */
export interface OgEmojiFace {
  /** The face's `unicode-range`; none means it covers every character. */
  range?: string
  /** The `src` descriptor: a `data:` URL with its format. */
  src: string
}

export interface OgFontData {
  /** The `@font-face` rules of `ogImage.fonts`. */
  css: string
  /** The families of `ogImage.fonts`; the emoji faces are declared under each of them too. */
  families: string[]
  emoji: OgEmojiFace[]
}

export const EMOJI_FAMILY = "Noto Color Emoji"

const MARKUP = /<style\b[\s\S]*?<\/style>|<[^>]*>/gi
const EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u
// oxlint-disable-next-line no-misleading-character-class -- the joiner, the variation selector and the keycap mark are matched one by one
const EMOJI_PARTS = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}‍️⃣]/gu

function textOf(html: string): string {
  return html
    .replace(MARKUP, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Math.min(parseInt(dec, 10), 0x10ffff)))
}

/** Whether the template's text holds a character of `\p{Extended_Pictographic}` (or a flag's regional indicator). */
export const holdsEmoji = (html: string): boolean => EMOJI.test(textOf(html))

/** The code points of the emoji in the text, with their joiners, selectors and modifiers. */
export function emojiCodePoints(html: string): number[] {
  return [...new Set((textOf(html).match(EMOJI_PARTS) ?? []).map((char) => char.codePointAt(0)!))]
}

/** `U+0000-00FF, U+0131, U+4??` as ranges. */
export function parseRange(range: string): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (const part of range.split(",")) {
    const match = /^\s*U\+([0-9a-f?]+)(?:-([0-9a-f]+))?\s*$/i.exec(part)
    if (!match) continue
    const from = match[1]!
    if (from.includes("?")) out.push([parseInt(from.replace(/\?/g, "0"), 16), parseInt(from.replace(/\?/g, "f"), 16)])
    else out.push([parseInt(from, 16), parseInt(match[2] ?? from, 16)])
  }
  return out
}

/** Whether a face with this `unicode-range` has a glyph for one of `points`. */
export function coversAny(range: string | undefined, points: number[]): boolean {
  if (range === undefined) return true
  const ranges = parseRange(range)
  return points.some((point) => ranges.some(([from, to]) => point >= from && point <= to))
}

const quoted = (name: string): string => JSON.stringify(name)

/** The `<style>` that goes in front of the template's HTML: the fonts' rules, and the emoji faces the text needs. */
export function fontStyle(html: string, data: OgFontData | undefined): string {
  if (!data) return ""
  const rules = data.css === "" ? [] : [data.css]
  if (data.emoji.length > 0 && holdsEmoji(html)) {
    const points = emojiCodePoints(html)
    for (const face of data.emoji) {
      if (!coversAny(face.range, points)) continue
      for (const family of [EMOJI_FAMILY, ...data.families]) {
        rules.push(
          `@font-face{font-family:${quoted(family)};src:${face.src};${face.range === undefined ? "" : `unicode-range:${face.range};`}font-display:block}`,
        )
      }
    }
  }
  return rules.length === 0 ? "" : `<style>${rules.join("\n")}</style>`
}

/** The template's HTML with its fonts in front. */
export const withFonts = (html: string, data: OgFontData | undefined): string => `${fontStyle(html, data)}${html}`
