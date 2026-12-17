import { afterEach, describe, it } from 'vitest'
import { SkipNavLink } from '../../solid/skip-nav-link.tsx'
import * as styles from '../../styles/skip-nav-link.ts'
import {
  expectRevealsAndSkips,
  expectSkipNavLink,
  linkLabel,
  targetId,
} from '../skip-nav-link-fixture.ts'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

function Page() {
  return (
    <>
      <SkipNavLink>{linkLabel}</SkipNavLink>
      <header>
        <a href="/">Home</a>
      </header>
      <main id={targetId}>
        <h1>Dashboard</h1>
      </main>
    </>
  )
}

describe('SkipNavLink', () => {
  it('renders the link to the main content with its classes, hidden until focused', async () => {
    await render(() => <Page />)
    expectSkipNavLink(styles.skipNavLinkClassName)
  })

  it('is revealed by focus and moves the focus to the main content on a press', async () => {
    await render(() => <Page />)
    await expectRevealsAndSkips()
  })
})
