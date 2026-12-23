/**
 * `/apply`: early access, a page of its own in the docs shell. The components are built; this round
 * hunts bugs and measures performance before the first release. Where it stands reads its numbers
 * at build time (`getApplyCounts`). No date anywhere.
 */
import { read, useData, useHead } from '@hamur/adapter-react'
import { getApplyCounts } from '#server'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { frameworks } from '../../../ui-showcase/src/site'
import { useFrameworkParam } from '../components/links'
import { Wall } from '../components/parts'
import { Article, Shell, type TocItem } from '../components/Shell'
import { EarlyAccess } from '../components/EarlyAccess'
import { nf } from '../lib/data'
import { hrefOf } from '../lib/sections'
import '../lib/takepart.css'

const DESCRIPTION =
  'The components are built. Apply to try them early and help find bugs and measure performance. No account, no sign-in.'

export const reads = { counts: read(getApplyCounts) }

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: 'Apply for early access', text: DESCRIPTION } }

const TOC: TocItem[] = [
  { id: 'testing', label: 'What we are testing' },
  { id: 'apply', label: 'Apply' },
  { id: 'next', label: 'What happens next' },
]

const TESTING: [string, string][] = [
  [
    'Bugs',
    'Behavior that differs between frameworks, server rendering and hydration, focus and keyboard edge cases, nested popups.',
  ],
  [
    'Performance',
    'Open and close times, memory over long sessions, and what the bundle really costs in your build.',
  ],
  [
    'Accessibility',
    'Screen readers, zoom, reduced motion and high contrast, on the devices you actually use.',
  ],
  [
    'Real apps',
    'Your forms, your styling setup, your router. Whether it fits a stack we have not thought of.',
  ],
]

const NEXT = [
  'We read every application, by hand.',
  'When a testing build is ready for your framework, we write to you with how to install it.',
  'With a GitHub username, we invite you to the repository so you can file what you find.',
]

export default function Apply() {
  const { components, dialogReact } = useData(reads).counts
  useHead({
    title: 'Apply for early access',
    meta: [{ name: 'description', content: DESCRIPTION }],
  })
  const [fw, setFramework] = useFrameworkParam()
  const links = [
    { href: `${GITHUB_URL}/issues/new`, label: 'Found a bug? Report it' },
    {
      href: hrefOf(fw.id, 'dialog', '#metrics'),
      label: "Today's measurements",
    },
  ]
  const stats: [string, string][] = [
    [String(components), 'Components'],
    [String(frameworks.length), 'Frameworks, one core'],
    [dialogReact == null ? '[N]' : nf(dialogReact), 'Dialog tests passing in React'],
  ]
  return (
    <Shell area="site" framework={[fw, setFramework]}>
      <Wall
        title="It’s built. Help us break it."
        lead="Every component now runs in React, Vue, Svelte, Solid and Angular on one shared core.
          Before the first release we want it to fail in front of us, not in front of you: we are
          hunting bugs and measuring performance in real apps. Apply, try it early, and tell us what
          breaks."
      />
      <Article toc={TOC} links={links}>
        <section aria-label="Where it stands" className="u-card u-stats u-mt" data-stack="">
          {stats.map(([value, label]) => (
            <div key={label} className="u-stat">
              <div className="u-stat-v">{value}</div>
              <div className="u-stat-k">{label}</div>
            </div>
          ))}
          <div className="u-stat">
            <div className="u-stat-v" data-small="">
              Testing
            </div>
            <div className="u-stat-k">Release after this round</div>
          </div>
        </section>

        <h2 id="testing" className="u-h2">
          What we are testing now
        </h2>
        <p className="u-p">The parts are done. This round is about finding what we missed.</p>
        <div className="u-defs">
          {TESTING.map(([title, text]) => (
            <div key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>

        <h2 id="apply" className="u-h2">
          Apply
        </h2>
        <p className="u-p">
          No account and no sign-in. Two answers get you a place in line; the rest help us place
          you.
        </p>
        <EarlyAccess />

        <h2 id="next" className="u-h2">
          What happens next
        </h2>
        <ol className="u-list u-box tp-steps">
          {NEXT.map((text, i) => (
            <li key={text}>
              <span className="tp-n">{String(i + 1).padStart(2, '0')}</span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </Article>
    </Shell>
  )
}
