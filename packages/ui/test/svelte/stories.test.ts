import { afterEach } from 'vitest'
import { Stories } from '../../svelte/stories'
import { storiesClassName } from '../../styles/stories.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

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
