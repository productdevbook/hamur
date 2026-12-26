import { afterEach } from 'vitest'
import { Citation, CitationList } from '../../solid/citation.tsx'
import { citationListClassName } from '../../styles/citation.ts'
import { cleanup } from './render.tsx'
import { itRendersParts } from './parts.tsx'

afterEach(cleanup)

itRendersParts([
  {
    name: 'CitationList',
    Component: CitationList,
    wrap: (child) => <Citation sources={[]}>{child()}</Citation>,
    slot: 'citation-list',
    tag: 'ol',
    className: citationListClassName,
  },
])
