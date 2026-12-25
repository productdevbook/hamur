/**
 * Reads the names `@hamur/ui-web` gives each part from the Custom Elements Manifests `scripts/ui/gen-parts.ts`
 * writes beside each component (`packages/ui-web/src/<id>/generated/custom-elements.json`, and one per
 * sub-entry such as `accordion/item`): the attributes, the properties, the events.
 *
 * A part is the declaration of the same name in the component's manifest. A sub-entry's root is the
 * part named after the sub-entry (`accordion/item` is `Item`), its other declarations keep their
 * names unless the component has one of that name already (then the sub-entry's name leads).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export interface WebName {
  /** As written in HTML or listened to: `default-open`, `onOpenChange`, `valuechange`. */
  name: string
  kind: 'attribute' | 'property' | 'event'
  /** The property an attribute reflects. */
  property: string | null
}

export interface WebPart {
  tag: string
  /** Every attribute, property and event of the element, in manifest order. */
  names: WebName[]
}

export interface WebComponent {
  index: string
  parts: Map<string, WebPart>
}

interface Manifest {
  modules: {
    declarations: {
      name: string
      tagName: string
      attributes?: { name: string; fieldName?: string }[]
      members?: { name: string }[]
      events?: { name: string }[]
    }[]
  }[]
}

const pascal = (name: string) => name.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase())

function partOf(declaration: Manifest['modules'][number]['declarations'][number]): WebPart {
  const names: WebName[] = []
  const reflected = new Set<string>()
  for (const attribute of declaration.attributes ?? []) {
    names.push({
      name: attribute.name,
      kind: 'attribute',
      property: attribute.fieldName ?? null,
    })
    if (attribute.fieldName) reflected.add(attribute.fieldName)
  }
  for (const member of declaration.members ?? [])
    if (!reflected.has(member.name))
      names.push({ name: member.name, kind: 'property', property: null })
  for (const event of declaration.events ?? [])
    names.push({ name: event.name, kind: 'event', property: null })
  return { tag: declaration.tagName, names }
}

const publicParts: Record<string, Record<string, string>> = {
  'phone-input': { Control: 'Input', Input: 'Search' },
  'masked-input': { Control: 'Input' },
  'currency-input': { Control: 'Input' },
  'number-field': { Control: 'Input' },
  'otp-field': { Slot: 'Input' },
}

export function readWeb(root: string, id: string): WebComponent | null {
  const base = resolve(root, 'packages/ui-web/src', id)
  const index = resolve(base, 'index.ts')
  if (!existsSync(index)) return null
  const folders = [
    { dir: base, sub: null as string | null },
    ...readdirSync(base, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(resolve(base, entry.name, 'generated')))
      .map((entry) => ({ dir: resolve(base, entry.name), sub: pascal(entry.name) })),
  ]
  const parts = new Map<string, WebPart>()
  for (const { dir, sub } of folders) {
    const file = resolve(dir, 'generated/custom-elements.json')
    if (!existsSync(file)) continue
    const manifest: Manifest = JSON.parse(readFileSync(file, 'utf8'))
    for (const declaration of manifest.modules.flatMap((m) => m.declarations)) {
      const name =
        sub === null
          ? (publicParts[id]?.[declaration.name] ?? declaration.name)
          : declaration.name === 'Root'
            ? sub
            : parts.has(declaration.name)
              ? `${sub}${declaration.name}`
              : declaration.name
      parts.set(name, partOf(declaration))
    }
  }
  if (id === 'color-picker')
    parts.get('Root')?.names.push({ name: 'onOpenChangeComplete', kind: 'property', property: null })
  if (id === 'form' || id === 'field' || id === 'color-picker')
    parts.get('Root')?.names.push({ name: 'actionsRef', kind: 'property', property: null })
  return parts.size ? { index, parts } : null
}
