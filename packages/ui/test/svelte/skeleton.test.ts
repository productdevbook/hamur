import { afterEach, describe } from 'vitest'
import { skeletonClassName } from '../../styles/skeleton.ts'
import { Skeleton } from '../../svelte/skeleton'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

describe('Skeleton', () => {
  itRendersParts([
    {
      name: 'Skeleton',
      Component: Skeleton,
      slot: 'skeleton',
      tag: 'div',
      className: skeletonClassName,
    },
  ])
})
