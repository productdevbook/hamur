import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/skip-nav-link.ts'
import { SkipNavLink } from '../../vue/skip-nav-link'
import {
  expectRevealsAndSkips,
  expectSkipNavLink,
  linkLabel,
  targetId,
} from '../skip-nav-link-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const page = () => [
  h(SkipNavLink, null, () => linkLabel),
  h('header', null, h('a', { href: '/' }, 'Home')),
  h('main', { id: targetId }, h('h1', null, 'Dashboard')),
]

describe('SkipNavLink', () => {
  it('renders the link to the main content with its classes, hidden until focused', async () => {
    await render(page)
    expectSkipNavLink(styles.skipNavLinkClassName)
  })

  it('is revealed by focus and moves the focus to the main content on a press', async () => {
    await render(page)
    await expectRevealsAndSkips()
  })
})
