import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { cn } from '../styles/utils.ts'
import { exportedNames, fixtureSource, loadFixture } from './names.ts'

const STYLES = join(dirname(fileURLToPath(import.meta.url)), '../styles')

describe('cn', () => {
  it('joins conditional classes', () => {
    expect(cn('a', false, undefined, { b: true, c: false }, ['d'])).toBe('a b d')
  })

  it('lets a later Tailwind class win over a conflicting earlier one', () => {
    expect(cn('px-2 py-1 bg-primary', 'px-4', 'bg-muted')).toBe('py-1 px-4 bg-muted')
  })

  it('exports the names of shadcn base-vega utils', () => {
    const ours = exportedNames(readFileSync(join(STYLES, 'utils.ts'), 'utf8'))
    expect(ours).toEqual(exportedNames(fixtureSource(loadFixture('utils'))))
  })
})
