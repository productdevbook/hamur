import { describe, expect, it } from 'vitest'
import {
  compareNames,
  cvaVariants,
  exportedNames,
  fixtureNames,
  fixtureSource,
  loadFixture,
} from './names.ts'

describe('names helper', () => {
  it('records where and when each fixture was fetched', () => {
    const names = fixtureNames()
    expect(names).toEqual(expect.arrayContaining(['button', 'card', 'dialog', 'neutral', 'utils']))
    for (const name of names) {
      const fixture = loadFixture(name)
      expect(fixture.source).toMatch(/^https:\/\/ui\.shadcn\.com\//)
      expect(fixture.fetched).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('reads the exported names of shadcn base-vega button and dialog', () => {
    expect(exportedNames(fixtureSource(loadFixture('button')))).toEqual([
      'Button',
      'buttonVariants',
    ])
    expect(exportedNames(fixtureSource(loadFixture('dialog')))).toEqual([
      'Dialog',
      'DialogClose',
      'DialogContent',
      'DialogDescription',
      'DialogFooter',
      'DialogHeader',
      'DialogOverlay',
      'DialogPortal',
      'DialogTitle',
      'DialogTrigger',
    ])
  })

  it('reads exports from declarations and renamed specifiers', () => {
    const source = [
      'export const a = 1',
      'export function b() {}',
      'export type C = string',
      'const d = 2',
      'export { d as e }',
    ].join('\n')
    expect(exportedNames(source)).toEqual(['C', 'a', 'b', 'e'])
  })

  it('reads the variant keys of shadcn base-vega buttonVariants', () => {
    expect(cvaVariants(fixtureSource(loadFixture('button')))).toEqual({
      buttonVariants: {
        variants: {
          variant: ['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'],
          size: ['default', 'xs', 'sm', 'lg', 'icon', 'icon-xs', 'icon-sm', 'icon-lg'],
        },
        defaultVariants: { variant: 'default', size: 'default' },
      },
    })
  })

  it('lists the names missing on our side and the extra ones', () => {
    expect(compareNames(['Button', 'ButtonGroup'], ['Button', 'buttonVariants'])).toEqual({
      missing: ['buttonVariants'],
      extra: ['ButtonGroup'],
    })
  })
})
