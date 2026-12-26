import { afterEach, describe } from 'vitest'
import { Header, HeaderRow } from '../../svelte/header'
import { headerClassName, headerRowClassName } from '../../styles/header.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './mount.ts'

afterEach(unmountAll)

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
      wrap: { Component: Header },
      slot: 'header-row',
      tag: 'div',
      className: headerRowClassName,
    },
  ])
})
