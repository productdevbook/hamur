import { describe, expect, it } from 'vitest'
import { REASONS } from '../src/events'
import {
  TABLE_OF_CONTENTS_DEFAULTS,
  getTableOfContentsDuplicateWarning,
  getTableOfContentsLabels,
  getTableOfContentsTargetWarning,
  getTableOfContentsValue,
} from '../src/table-of-contents'

describe('TABLE_OF_CONTENTS_DEFAULTS', () => {
  it('has no current section and moves focus to the target', () => {
    expect(TABLE_OF_CONTENTS_DEFAULTS).toEqual({ value: null, focusTarget: true })
  })
})

describe('REASONS', () => {
  it('has the reason of a changed fragment', () => {
    expect(REASONS.hashChange).toBe('hash-change')
  })
})

describe('getTableOfContentsLabels', () => {
  it('names the landmark in English, or as given', () => {
    expect(getTableOfContentsLabels(undefined)).toEqual({ root: 'On this page' })
    expect(getTableOfContentsLabels({ root: undefined })).toEqual({ root: 'On this page' })
    expect(getTableOfContentsLabels({ root: 'Contents' })).toEqual({ root: 'Contents' })
  })
})

describe('getTableOfContentsValue', () => {
  it.each([
    { href: '#install', value: 'install' },
    { href: '/docs/start?a=1#install', value: 'install' },
    { href: '#caf%C3%A9', value: 'café' },
    { href: '#50%', value: '50%' },
    { href: '#', value: null },
    { href: '/docs/start', value: null },
    { href: undefined, value: null },
  ])('gives $value for $href', ({ href, value }) => {
    expect(getTableOfContentsValue(href)).toBe(value)
  })
})

describe('the warnings', () => {
  it('name the section and what to do', () => {
    expect(getTableOfContentsTargetWarning('install')).toContain('`id="install"`')
    expect(getTableOfContentsDuplicateWarning('install')).toContain('two Links point to "install"')
  })
})
