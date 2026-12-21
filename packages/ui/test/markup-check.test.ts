import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { frameworks, type Framework } from '../registry.ts'
import { findState } from '../scripts/markup-check.ts'

// docs/design/10-ui.md, Markup rules: scripts/markup-check.ts over a planted package root, one
// file per framework folder.
let root = ''

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = ''
})

function plant(fw: Framework, source: string) {
  root = mkdtempSync(join(tmpdir(), 'markup-check-'))
  for (const framework of frameworks) mkdirSync(join(root, framework))
  writeFileSync(join(root, fw, 'part.ts'), source)
  return findState(root)
}

const angularPart = (body: string) => `import { Directive } from '@angular/core'

@Directive({ selector: '[uiPart]' })
export class Part {
  constructor() {
    ${body}
  }
}
`

describe('markup-check', () => {
  it('passes an Angular part that holds no state, effect or render hook', () => {
    expect(
      plant('angular', angularPart('// Renders after render, in an effect of the primitive.')),
    ).toEqual([])
  })

  it.each([
    { name: 'afterRenderEffect', body: 'afterRenderEffect(() => {})' },
    { name: 'afterNextRender', body: 'afterNextRender(() => {})' },
    { name: 'afterEveryRender', body: 'afterEveryRender(() => {})' },
    { name: 'AfterRenderEffect', body: 'AfterRenderEffect(() => {})' },
    { name: 'effect', body: 'effect(() => {})' },
    { name: 'ngAfterViewInit', body: '}\n  ngAfterViewInit() {' },
    { name: 'ngOnChanges', body: '}\n  ngOnChanges() {' },
  ])('fails an Angular part that calls $name', ({ name, body }) => {
    const found = plant('angular', angularPart(body))
    expect(found).toHaveLength(1)
    expect(found[0]).toMatch(new RegExp(`^angular/part\\.ts:\\d+: .*${name}`))
  })

  it.each([
    { fw: 'react' as const, call: 'useEffect(() => {}, [])' },
    { fw: 'vue' as const, call: 'onMounted(() => {})' },
    { fw: 'svelte' as const, call: 'let library = $state.raw()' },
    { fw: 'angular' as const, call: 'afterNextRender(() => {})' },
    { fw: 'solid' as const, call: 'const [state, setState] = createSignal()' },
  ])('passes a $fw part that holds the state of an import() of a client module', ({ fw, call }) => {
    const load = "const unovis = () => import('./chart-unovis.client')"
    expect(plant(fw, `${load}\n${call}\n`)).toEqual([])
    expect(plant(fw, `${load}\nsetTimeout(() => {})\n`)).toHaveLength(1)
  })

  it.each([
    { fw: 'react' as const, call: 'useLayoutEffect(() => {})' },
    { fw: 'vue' as const, call: 'watchEffect(() => {})' },
    { fw: 'solid' as const, call: 'createRenderEffect(() => {})' },
    { fw: 'svelte' as const, call: '$effect.pre(() => {})' },
  ])('fails a $fw part that calls $call', ({ fw, call }) => {
    expect(plant(fw, `export function part() {\n  ${call}\n}\n`)).toEqual([
      `${fw}/part.ts:2: ${call}`,
    ])
  })
})
