import { afterEach } from 'vitest'
import { Stories } from '../../angular/stories/stories.ts'
import { storiesClassName } from '../../styles/stories.ts'
import { unmountAll } from './render.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'Stories',
    imports: [Stories],
    template: `<div uiStories [count]="2" aria-label="Walk" class="mt-7"></div>`,
    slot: 'stories',
    tag: 'div',
    className: storiesClassName,
  },
])
