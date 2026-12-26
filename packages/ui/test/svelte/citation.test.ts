import { afterEach } from 'vitest'
import { Citation, CitationList } from '../../svelte/citation'
import { citationListClassName } from '../../styles/citation.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'CitationList',
    Component: CitationList,
    wrap: { Component: Citation, props: { sources: [] } },
    slot: 'citation-list',
    tag: 'ol',
    className: citationListClassName,
  },
])
