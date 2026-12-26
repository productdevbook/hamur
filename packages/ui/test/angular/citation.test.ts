import { afterEach } from 'vitest'
import { Citation, CitationList } from '../../angular/citation/citation.ts'
import { citationListClassName } from '../../styles/citation.ts'
import { unmountAll } from './render.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'CitationList',
    imports: [Citation, CitationList],
    template: `<ng-container uiCitation [sources]="[]"><ol uiCitationList class="mt-7"></ol></ng-container>`,
    slot: 'citation-list',
    tag: 'ol',
    className: citationListClassName,
  },
])
