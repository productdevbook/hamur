import { afterEach, describe } from 'vitest'
import { Header, HeaderRow } from '../../solid/header.tsx'
import { headerClassName, headerRowClassName } from '../../styles/header.ts'
import { itRendersParts } from './parts.tsx'
import { cleanup } from './render.tsx'

afterEach(cleanup)

describe('Header', () => {
  itRendersParts([
    {
      name: 'Header',
      Component: Header,
      slot: 'header',
      tag: 'header',
      className: headerClassName,
    },
    {
      name: 'HeaderRow',
      Component: HeaderRow,
      wrap: (child) => <Header>{child()}</Header>,
      slot: 'header-row',
      tag: 'div',
      className: headerRowClassName,
    },
  ])
})
