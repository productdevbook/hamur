/** The sidebar's choices: what each is called, and the small picture of each option. */
import type { CSSProperties } from 'react'
import { IconShape } from './icons'
import {
  ACCENTS,
  BASES,
  FONTS,
  HIGHLIGHTS,
  ICONS,
  MENUS,
  RADII,
  STYLES,
  colorsOf,
  familyOf,
  menuColors,
  type Choice,
  type Config,
  type CreateData,
  type Mode,
} from '../lib/ui-create'

export type Row = Exclude<Choice, 'pointer'>
export interface Option {
  name: string
  note?: string
}

export const GROUPS: { title: string; tip: string; rows: [key: Row, label: string][] }[] = [
  { title: 'Theme', tip: 'Shuffle the style', rows: [['style', 'Style']] },
  {
    title: 'Color',
    tip: 'Shuffle the colors',
    rows: [
      ['base', 'Base'],
      ['accent', 'Accent'],
      ['chart', 'Charts'],
    ],
  },
  {
    title: 'Type and icons',
    tip: 'Shuffle type and icons',
    rows: [
      ['heading', 'Heading'],
      ['body', 'Text'],
      ['icons', 'Icons'],
    ],
  },
  {
    title: 'Shape and menus',
    tip: 'Shuffle shape and menus',
    rows: [
      ['radius', 'Radius'],
      ['menu', 'Menu'],
      ['highlight', 'Highlight'],
    ],
  },
]

export const TITLES: Record<Row, string> = {
  style: 'Style',
  base: 'Base color',
  accent: 'Accent',
  chart: 'Charts',
  heading: 'Heading font',
  body: 'Text font',
  icons: 'Icons',
  radius: 'Radius',
  menu: 'Menu surface',
  highlight: 'Menu highlight',
}

export const cap = (text: string) => text[0].toUpperCase() + text.slice(1)
export const hueName = (accent: number) => (accent ? cap(ACCENTS[accent]) : 'Same as base')

const named = (list: readonly (readonly [string, string])[]): Option[] =>
  list.map(([name, note]) => ({ name, note }))
const hues = ACCENTS.map((_, at) => ({ name: hueName(at) }))
const fonts = FONTS.map(([name]) => ({ name }))

export const OPTIONS: Record<Row, Option[]> = {
  style: STYLES,
  base: BASES.map((name) => ({
    name: cap(name),
    note: name === 'hamur' ? 'Warm paper and ink' : '',
  })),
  accent: hues,
  chart: hues,
  heading: fonts,
  body: fonts,
  icons: ICONS.map(([, name]) => ({ name })),
  radius: named(RADII),
  menu: named(MENUS),
  highlight: named(HIGHLIGHTS),
}

const STYLE_SHAPES: CSSProperties[] = [
  { width: 20, height: 14, borderRadius: 4 },
  { width: 20, height: 9, borderRadius: 2 },
  { width: 20, height: 14, borderRadius: 99 },
  {
    width: 20,
    height: 14,
    borderRadius: 4,
    background: 'var(--line-strong)',
    borderColor: 'transparent',
  },
  { width: 22, height: 18, borderRadius: 5 },
]

const Shape = ({ style }: { style: CSSProperties }) => (
  <span aria-hidden="true" className="uc-look">
    <span style={style} />
  </span>
)
const dot = (background: string) => (
  <Shape
    style={{
      width: 18,
      height: 18,
      borderRadius: 99,
      background,
      borderColor: 'var(--line-strong)',
    }}
  />
)

/** The picture of option `at` of a row, on the theme `c`. */
export function Look({
  row,
  at,
  c,
  data,
  mode,
}: {
  row: Row
  at: number
  c: Config
  data: CreateData
  mode: Mode
}) {
  const next = { ...c, [row]: at }
  if (row === 'style') return <Shape style={STYLE_SHAPES[at]} />
  if (row === 'base') return dot(data.bases[at][mode]['muted-foreground'])
  if (row === 'accent') return dot(colorsOf(next, mode, data.bases).primary)
  if (row === 'chart') return dot(colorsOf(next, mode, data.bases)['chart-2'])
  if (row === 'heading' || row === 'body') {
    return (
      <span aria-hidden="true" className="uc-look uc-aa" style={{ fontFamily: familyOf(at) }}>
        Aa
      </span>
    )
  }
  if (row === 'icons') {
    return (
      <span aria-hidden="true" className="uc-look">
        <svg viewBox="0 0 24 24" className="uc-glyph">
          <IconShape library={ICONS[at][0]} name="heart" />
        </svg>
      </span>
    )
  }
  if (row === 'radius') {
    return <Shape style={{ width: 18, height: 18, borderRadius: [0, 3, 5, 7, 9][at] }} />
  }
  const menu = { ...colorsOf(next, mode, data.bases), ...menuColors(next, mode, data.bases) }
  return row === 'menu' ? (
    <Shape style={{ width: 20, height: 16, borderRadius: 4, background: menu.popover }} />
  ) : (
    <Shape style={{ width: 20, height: 10, borderRadius: 3, background: menu.accent }} />
  )
}

/** A whole theme in three bands: its button, a chart color and its muted ground. */
export function ThemeLook({ c, data, mode }: { c: Config; data: CreateData; mode: Mode }) {
  const colors = colorsOf(c, mode, data.bases)
  const bands = [colors.primary, colors['chart-2'], colors.muted]
  const background = `linear-gradient(90deg, ${bands
    .map((color, at) => `${color} ${at * 33.4}% ${(at + 1) * 33.4}%`)
    .join(', ')})`
  return (
    <Shape
      style={{
        width: 22,
        height: 18,
        borderRadius: 5,
        background,
        borderColor: 'var(--line-strong)',
      }}
    />
  )
}
