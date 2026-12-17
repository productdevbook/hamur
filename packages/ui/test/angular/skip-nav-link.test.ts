import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import { SkipNavLink } from '../../angular/skip-nav-link/skip-nav-link.ts'
import * as styles from '../../styles/skip-nav-link.ts'
import {
  expectRevealsAndSkips,
  expectSkipNavLink,
  linkLabel,
  targetId,
} from '../skip-nav-link-fixture.ts'
import { render, unmountAll } from './render.ts'

afterEach(unmountAll)

@Component({
  imports: [SkipNavLink],
  template: `
    <a uiSkipNavLink>${linkLabel}</a>
    <header><a href="/">Home</a></header>
    <main id="${targetId}"><h1>Dashboard</h1></main>
  `,
})
class Page {}

describe('SkipNavLink', () => {
  it('renders the link to the main content with its classes, hidden until focused', async () => {
    await render(Page)
    expectSkipNavLink(styles.skipNavLinkClassName)
  })

  it('is revealed by focus and moves the focus to the main content on a press', async () => {
    await render(Page)
    await expectRevealsAndSkips()
  })
})
