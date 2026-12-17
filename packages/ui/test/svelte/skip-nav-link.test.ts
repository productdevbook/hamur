import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/skip-nav-link.ts'
import {
  expectRevealsAndSkips,
  expectSkipNavLink,
  linkLabel,
  targetId,
} from '../skip-nav-link-fixture.ts'
import SkipNavLinkFixture from './fixtures/SkipNavLinkFixture.svelte'
import { mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const props = { label: linkLabel, targetId }

describe('SkipNavLink', () => {
  it('renders the link to the main content with its classes, hidden until focused', async () => {
    await mount(SkipNavLinkFixture, props)
    expectSkipNavLink(styles.skipNavLinkClassName)
  })

  it('is revealed by focus and moves the focus to the main content on a press', async () => {
    await mount(SkipNavLinkFixture, props)
    await expectRevealsAndSkips()
  })
})
