/** The chosen icon library in the previews. */
import { createContext, createElement, useContext, useEffect } from 'react'
import { iconSets, type IconLibrary, type IconName } from '../../../../packages/ui/icons/sets.ts'
import { iconOf } from '../../../../packages/ui/icons/swap.ts'

export const IconContext = createContext<IconLibrary>('lucide')

const camel = (name: string) => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())

export function IconShape({ library, name }: { library: IconLibrary; name: IconName }) {
  return iconSets[library][name].map(([tag, attributes], at) =>
    createElement(tag, {
      key: at,
      ...Object.fromEntries(Object.entries(attributes).map(([key, value]) => [camel(key), value])),
    }),
  )
}

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <IconShape library={useContext(IconContext)} name={name} />
    </svg>
  )
}

const SVG = 'http://www.w3.org/2000/svg'

/** The library's drawing beside the component's own, which CSS hides: React keeps its own nodes. */
function draw(svg: Element, library: IconLibrary) {
  const own = [...svg.children].filter((child) => !child.hasAttribute('data-uc-icon'))
  const icon =
    library === 'lucide' || own.length === 0
      ? undefined
      : iconOf(own.map((el) => ({ tag: el.localName, attr: (name) => el.getAttribute(name) })))
  svg.querySelector(':scope > [data-uc-icon]')?.remove()
  svg.toggleAttribute('data-uc-icons', icon !== undefined)
  if (!icon) return
  const group = document.createElementNS(SVG, 'g')
  group.setAttribute('data-uc-icon', icon)
  for (const [tag, attributes] of iconSets[library][icon]) {
    const shape = document.createElementNS(SVG, tag)
    for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value)
    group.append(shape)
  }
  svg.append(group)
}

/**
 * Draws the registry's icons in the previews and their popups from `library`, as the items under
 * `/r/icons/<library>/` have them.
 */
export function usePreviewIcons(library: IconLibrary) {
  useEffect(() => {
    const all = (root: ParentNode) => {
      for (const svg of root.querySelectorAll('[data-slot] svg')) draw(svg, library)
    }
    all(document)
    const observer = new MutationObserver((records) => {
      const changed = new Set<Element>()
      for (const { target, addedNodes } of records) {
        const svg = (target as Element).closest('[data-slot] svg')
        if (svg) changed.add(svg)
        for (const node of addedNodes) {
          if (!(node instanceof Element)) continue
          if (node.matches('[data-slot] svg')) changed.add(node)
          for (const inner of node.querySelectorAll('svg')) {
            if (inner.matches('[data-slot] svg')) changed.add(inner)
          }
        }
      }
      for (const svg of changed) draw(svg, library)
      observer.takeRecords()
    })
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [library])
}
