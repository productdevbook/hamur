import { afterEach } from 'vitest'
import { Stories } from '../../solid/stories.tsx'
import { storiesClassName } from '../../styles/stories.ts'
import { cleanup } from './render.tsx'
import { itRendersParts } from './parts.tsx'

afterEach(cleanup)

itRendersParts([
  {
    name: 'Stories',
    Component: Stories,
    props: { count: 2, 'aria-label': 'Walk' },
    slot: 'stories',
    tag: 'div',
    className: storiesClassName,
  },
])
