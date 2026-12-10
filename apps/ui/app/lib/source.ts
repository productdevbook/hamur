/**
 * The example files as the page shows them. React, Vue, Svelte and Solid examples mark each part
 * with `play('<Part>')` (`src/examples/play.ts`, read by `play-source.ts`); Angular examples need
 * no mark, since the page adds the props to the template and compiles it again (the examples are
 * compiled just in time).
 */
import { markedParts, ownAttrs, rewriteMarks, withoutPlay } from '../../../ui-showcase/src/examples/play-source'
import type { ComponentData, Fw } from './data'

const SENTINEL = '\u0000'

/** The selector attribute of a part in an Angular template. */
const ngSelector = (component: string, part: string) =>
  part === component ? `hamur${component}` : `hamur${component}${part}`

/**
 * The usage code a page without a live example shows on its stage (BN-265 question 1): a component
 * of the app's own that puts the parts around its children, with the same marks as an example
 * file, so the playground's props are written into it.
 */
export function usageSource(data: ComponentData, id: string, fw: Fw) {
  const c = data.component
  const one = data.parts.length === 1 && data.parts[0].name === c
  const pkg = `'@hamur/ui-${fw}/${id}'`
  const mark = (part: string) =>
    fw === 'vue' ? `v-bind="play('${part}')"` : `{...play('${part}')}`
  // The parts, around the children (`inner`) when the component is one part.
  const parts = (indent: string, inner: string) =>
    one
      ? [`${indent}<${c} ${mark(c)}>`, `${indent}  ${inner}`, `${indent}</${c}>`]
      : [
          ...data.parts.map((p) => `${indent}<${c}.${p.name} ${mark(p.name)} />`),
          `${indent}${inner}`,
        ]
  switch (fw) {
    case 'vue':
      return [
        '<script setup lang="ts">',
        `import { ${c} } from ${pkg}`,
        "import { play } from '../play'",
        '</script>',
        '',
        '<template>',
        ...parts('  ', '<slot />'),
        '</template>',
        '',
      ].join('\n')
    case 'svelte':
      return [
        '<script lang="ts">',
        "  import type { Snippet } from 'svelte'",
        `  import { ${c} } from ${pkg}`,
        "  import { play } from '../play'",
        '',
        '  let { children }: { children: Snippet } = $props()',
        '</script>',
        '',
        ...parts('', '{@render children()}'),
        '',
      ].join('\n')
    case 'angular':
      return [
        "import { Component } from '@angular/core'",
        `import { ${c} } from ${pkg}`,
        '',
        '@Component({',
        "  selector: 'app-providers',",
        `  imports: [${c}],`,
        '  template: `',
        ...(one
          ? [
              `    <ng-container ${ngSelector(c, c)}>`,
              '      <ng-content />',
              '    </ng-container>',
            ]
          : [
              ...data.parts.map((p) => `    <div ${ngSelector(c, p.name)}></div>`),
              '    <ng-content />',
            ]),
        '  `,',
        '})',
        'export class Providers {}',
        '',
      ].join('\n')
    default: {
      const type =
        fw === 'solid'
          ? ["import type { JSX } from 'solid-js'", 'JSX.Element']
          : ["import type { ReactNode } from 'react'", 'ReactNode']
      return [
        type[0],
        `import { ${c} } from ${pkg}`,
        "import { play } from '../play'",
        '',
        `export default function Providers(props: { children: ${type[1]} }) {`,
        '  return (',
        ...(one
          ? parts('    ', '{props.children}')
          : ['    <>', ...parts('      ', '{props.children}'), '    </>']),
        '  )',
        '}',
        '',
      ].join('\n')
    }
  }
}

/** The parts an example lets the playground set props on. */
export function playableParts(raw: string, fw: Fw, component: string, parts: string[]) {
  if (fw === 'angular') {
    return parts.filter((p) => new RegExp(`\\b${ngSelector(component, p)}(?![\\w-])`).test(raw))
  }
  const found = new Set(markedParts(raw))
  return parts.filter((p) => found.has(p))
}

/** Adds attributes after each part's selector in an Angular template. */
export function addToAngular(
  template: string,
  component: string,
  attrs: (part: string, tag: string) => string[],
) {
  return template.replace(
    /(?<=\s)hamur([A-Z]\w*)(?![\w-])/g,
    (match: string, rest: string, offset: number) => {
      const part = rest === component ? component : rest.slice(component.length)
      if (!rest.startsWith(component) || !part) return match
      const tag = template.slice(template.lastIndexOf('<', offset) + 1).match(/^[\w-]+/)?.[0] ?? ''
      const extra = attrs(part, tag)
      return extra.length ? `${match} ${extra.join(' ')}` : match
    },
  )
}

/** A part's mark while the file is rewritten: `\u0001Root\u0001`, removed before it is shown. */
const PART = '\u0001'
// oxlint-disable-next-line no-control-regex -- \u0001 is the part mark's sentinel
const PART_MARK = /[ \t]?\u0001\w+\u0001/g

/** The index after the `>` that ends the tag whose attributes `from` is in (`{…}` and quotes skipped). */
function tagEnd(code: string, from: number) {
  let depth = 0
  let quote = ''
  for (let i = from; i < code.length; i++) {
    const c = code[i]
    if (quote) {
      if (c === quote) quote = ''
      continue
    }
    if (depth === 0 && (c === '"' || c === "'")) quote = c
    else if (c === '{') depth++
    else if (c === '}') depth--
    else if (c === '>' && depth === 0) return i + 1
  }
  return -1
}

/** The index after the closing tag of an element named `name` opened before `from`, or -1. */
function closeOf(code: string, name: string, from: number) {
  const re = new RegExp(`<(/?)${name.replace(/[.$]/g, '\\$&')}(?![\\w.:-])`, 'g')
  re.lastIndex = from
  let depth = 1
  for (let m = re.exec(code); m; m = re.exec(code)) {
    if (m[1]) {
      if (--depth === 0) {
        const gt = code.indexOf('>', m.index)
        return gt < 0 ? -1 : gt + 1
      }
    } else {
      const end = tagEnd(code, re.lastIndex)
      if (end > 0 && code[end - 2] !== '/') depth++
    }
  }
  return -1
}

/**
 * Each line's part (07 · Page 2, the code follows the demo): a mark sits in its part's opening tag,
 * so the part spans that tag to its closing tag; a line takes the innermost part around it.
 */
function partsOfLines(code: string) {
  const starts = [0]
  for (let i = code.indexOf('\n'); i >= 0; i = code.indexOf('\n', i + 1)) starts.push(i + 1)
  const lineAt = (offset: number) => {
    let lo = 0
    let hi = starts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (starts[mid] <= offset) lo = mid
      else hi = mid - 1
    }
    return lo
  }
  const parts: (string | null)[] = starts.map(() => null)
  // oxlint-disable-next-line no-control-regex -- \u0001 is the part mark's sentinel
  for (const m of code.matchAll(/\u0001(\w+)\u0001/g)) {
    const at = m.index!
    const open = code.lastIndexOf('<', at)
    const name = open < 0 ? null : code.slice(open + 1).match(/^[\w.:-]+/)?.[0]
    const end = name ? tagEnd(code, at) : -1
    if (!name || end < 0) continue
    const close = code[end - 2] === '/' ? end : closeOf(code, name, end)
    const last = lineAt((close < 0 ? end : close) - 1)
    // Marks come in document order, so an inner part's lines overwrite its parent's.
    for (let line = lineAt(open); line <= last; line++) parts[line] = m[1]
  }
  return parts
}

/**
 * The file as shown and copied: the `play` import dropped, each mark replaced by the props the
 * reader changed. Returns the code, the zero-based lines that changed, and each line's part (from
 * the marks; Angular: from the part's selector), null for a line outside every part.
 */
export function shownSource(
  raw: string,
  fw: Fw,
  component: string,
  changed: Record<string, string[]>,
): { code: string; lines: Set<number>; parts: (string | null)[] } {
  // Each part's mark first; its own handlers come back as attributes; the changed props follow,
  // marked for the lines.
  const marked =
    fw === 'angular'
      ? addToAngular(withoutPlay(raw), component, (part) => [
          `${PART}${part}${PART}`,
          ...(changed[part]?.length ? [`${SENTINEL}${changed[part].join(' ')}`] : []),
        ])
      : rewriteMarks(raw, (mark) => [
          `${PART}${mark.part}${PART}`,
          ...ownAttrs(mark),
          ...(changed[mark.part] ?? []).map((a) => `${SENTINEL}${a}`),
        ])
  const partOfLine = partsOfLines(marked)
  const lines = new Set<number>()
  const parts: (string | null)[] = []
  const out: string[] = []
  marked.split('\n').forEach((line, i) => {
    let text = line
    if (text.includes(PART)) {
      text = text.replace(PART_MARK, '')
      // A mark on a line of its own leaves nothing to show.
      if (!text.trim()) return
    }
    if (text.includes(SENTINEL)) {
      lines.add(out.length)
      text = text.replaceAll(SENTINEL, '')
    }
    parts.push(partOfLine[i])
    out.push(text)
  })
  return { code: out.join('\n'), lines, parts }
}

/** The part tree of an example, read from its React file: each part once, with its depth. */
export function partTree(reactSource: string, component: string) {
  const tree: { part: string; depth: number }[] = []
  const seen = new Set<string>()
  let depth = 0
  const open = new RegExp(`<(/?)${component}(?:\\.(\\w+))?(?![\\w.])`, 'g')
  let match: RegExpExecArray | null
  while ((match = open.exec(reactSource))) {
    const part = match[2] ?? component
    if (match[1]) {
      depth--
      continue
    }
    // Find the end of the opening tag, skipping `{…}` expressions.
    let i = open.lastIndex
    let braces = 0
    while (i < reactSource.length) {
      const c = reactSource[i]
      if (c === '{') braces++
      else if (c === '}') braces--
      else if (c === '>' && braces === 0) break
      i++
    }
    const selfClosing = reactSource[i - 1] === '/'
    if (!seen.has(part)) {
      seen.add(part)
      tree.push({ part, depth })
    }
    if (!selfClosing) depth++
    open.lastIndex = i + 1
  }
  return tree
}
