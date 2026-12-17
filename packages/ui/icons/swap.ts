/**
 * The registry's files draw their icons as inlined lucide elements. This finds them in a file's
 * source and writes another library's in their place.
 */
import { iconSets, iconSignatures, type IconLibrary, type IconName } from './sets.ts'

const GEOMETRY = ['cx', 'cy', 'd', 'height', 'points', 'r', 'rx', 'width', 'x', 'y']

/** An icon's elements as one string, whatever the order they or their attributes are written in. */
export const signatureOf = (elements: { tag: string; attr: (name: string) => string | null }[]) =>
  elements
    .map(({ tag, attr }) => {
      const geometry = GEOMETRY.filter((name) => attr(name) !== null)
      return `${tag} ${geometry.map((name) => `${name}=${attr(name)}`).join(' ')}`
    })
    .toSorted()
    .join('|')

/** The icon the elements draw, if it is one of the registry's. */
export const iconOf = (elements: Parameters<typeof signatureOf>[0]): IconName | undefined =>
  iconSignatures[signatureOf(elements)]

const ELEMENT =
  '<(?:path|rect|circle|polygon|line|polyline|ellipse)\\b(?:\\s+[\\w:-]+="[^"]*")*\\s*(?:/>|>\\s*</\\w+>)'
const GROUP = new RegExp(`${ELEMENT}(?:\\s*${ELEMENT})*`, 'g')

const camel = (name: string) => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())

/**
 * `source` with the library's icons. An icon counts only when its elements are all its parent holds,
 * so one built from expressions stays as it is.
 */
export function swapIcons(source: string, library: IconLibrary, react = false): string {
  return source.replace(GROUP, (group, at: number) => {
    const before = source.slice(0, at).trimEnd()
    const after = source.slice(at + group.length).trimStart()
    if (!/<[^/!][^<]*[^/]>$|<>$/.test(before) || !after.startsWith('</')) return group
    const elements = [...group.matchAll(/<(\w+)([^>]*?)\/?>/g)].map(([, tag, text]) => {
      const attributes = new Map(
        [...text.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]),
      )
      return { tag, attr: (name: string) => attributes.get(name) ?? null }
    })
    const icon = iconOf(elements)
    if (!icon) return group
    const gap = /\n[ \t]*$/.exec(source.slice(0, at))?.[0] ?? ''
    return iconSets[library][icon]
      .map(([tag, attributes]) => {
        const text = Object.entries(attributes)
          .map(([name, value]) => ` ${react ? camel(name) : name}="${value}"`)
          .join('')
        return `<${tag}${text} />`
      })
      .join(gap)
  })
}
