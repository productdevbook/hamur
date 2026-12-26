import { h } from 'vue'
import { afterEach } from 'vitest'
import { Citation, CitationList } from '../../vue/citation'
import { citationListClassName } from '../../styles/citation.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'CitationList',
    Component: CitationList,
    wrap: (child) => h(Citation, { sources: [] }, () => child),
    slot: 'citation-list',
    tag: 'ol',
    className: citationListClassName,
  },
])
