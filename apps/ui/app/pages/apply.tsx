/**
 * `/apply`: early access. The components are built; this round hunts bugs and measures performance
 * before 1.0. No date anywhere.
 */
import { useHead } from '@hamur/adapter-react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { Cap } from '../components/Cap'
import { EarlyAccess } from '../components/EarlyAccess'
import { useFrameworkParam } from '../components/links'
import { Wall } from '../components/parts'
import { Shell } from '../components/Shell'
import { hrefOf } from '../lib/sections'
import '../lib/takepart.css'

const DESCRIPTION =
  'The components are built. Apply to try them early and help find bugs and measure performance. No account, no sign-in.'

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: 'Apply for early access', text: DESCRIPTION } }

const TESTING: [string, string][] = [
  [
    'Bugs',
    'Behavior that differs between frameworks, server rendering and hydration, focus and keyboard edge cases, nested popups.',
  ],
  [
    'Performance',
    'Open and close times, memory over long sessions, and what the bundle costs in your build.',
  ],
  [
    'Accessibility',
    'Screen readers, zoom, reduced motion and high contrast, on the devices you use.',
  ],
  ['Real apps', 'Your forms, your styling setup, your router.'],
]

const NEXT = [
  'We read every application by hand.',
  'When a testing build is ready for your framework, we write to you with how to install it.',
  'With a GitHub username, we invite you to the repository.',
]

export default function Apply() {
  useHead({
    title: 'Apply for early access',
    meta: [{ name: 'description', content: DESCRIPTION }],
  })
  const framework = useFrameworkParam()
  return (
    <Shell area="site" framework={framework}>
      <Wall
        title="Break it before 1.0"
        lead="Every component runs in React, Vue, Svelte, Solid and Angular. Use one in a real app and tell us where it fails."
      >
        <ol className="tp-next">
          {NEXT.map((text, i) => (
            <li key={text}>
              <Cap size={52} aria-hidden="true">
                {String(i + 1)}
              </Cap>
              <span>{text}</span>
            </li>
          ))}
        </ol>
        <EarlyAccess />
      </Wall>
      <section className="u-split" aria-labelledby="testing">
        <h2 id="testing">Where to press</h2>
        <dl className="tp-testing">
          {TESTING.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="u-split" aria-labelledby="found">
        <h2 id="found">Found one already?</h2>
        <div className="u-prose">
          <p>
            You do not need to apply to{' '}
            <a href={`${GITHUB_URL}/issues/new`} rel="noreferrer">
              report a bug
            </a>
            . The size and tests of each component are on its page, for example{' '}
            <a href={hrefOf(framework[0].id, 'dialog', '#metrics')}>Dialog</a>.
          </p>
        </div>
      </section>
    </Shell>
  )
}
