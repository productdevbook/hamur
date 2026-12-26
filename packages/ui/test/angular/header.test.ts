import { afterEach, describe } from 'vitest'
import { Header, HeaderRow } from '../../angular/header/header.ts'
import { headerClassName, headerRowClassName } from '../../styles/header.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Header', () => {
  itRendersParts([
    {
      name: 'Header',
      imports: [Header],
      template: `<header uiHeader class="mt-7"></header>`,
      slot: 'header',
      tag: 'header',
      className: headerClassName,
    },
    {
      name: 'HeaderRow',
      imports: [Header, HeaderRow],
      template: `<header uiHeader><div uiHeaderRow class="mt-7"></div></header>`,
      slot: 'header-row',
      tag: 'div',
      className: headerRowClassName,
    },
  ])
})
