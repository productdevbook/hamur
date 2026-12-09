/**
 * `/apply`: early access, a page of its own in the docs shell (`Apply.dc.html`, BN-336), no longer
 * a sheet. The components are built; this round hunts bugs and measures performance before the
 * first release. Where it stands reads its numbers at build time: the pages of `pages.ts` and the
 * Dialog tests passing in React (`scripts/ui/reports/tests-by-component.json`). No date anywhere (07 · Rules).
 */
import { useLoaderData } from 'react-router'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { frameworks } from '../../../ui-showcase/src/site'
import { DocsLayout, useFrameworkParam, type TocItem } from '../components/DocsLayout'
import { EarlyAccess } from '../components/EarlyAccess'
import { loadTestsByComponent, nf, suiteFramework } from '../lib/data'
import { pages } from '../lib/pages'
import { hrefOf } from '../lib/sections'
import '../lib/takepart.css'

const DESCRIPTION =
  'The components are built. Apply to try them early and help find bugs and measure performance. No account, no sign-in.'

export const meta = () => [
  { title: 'Apply for early access · hamur' },
  { name: 'description', content: DESCRIPTION },
]

/** What the page shares when its link is posted (`root.tsx`). */
export const handle = { share: { title: 'Apply for early access', text: DESCRIPTION } }

/** Only what the page shows: the page count and Dialog's tests passing in React. */
export async function loader() {
  const tests = await loadTestsByComponent()
  let dialogReact: number | null = null
  for (const [suite, counts] of Object.entries(tests.components.dialog ?? {})) {
    if (suiteFramework(suite) !== 'react') continue
    dialogReact = (dialogReact ?? 0) + counts.passed
  }
  return { components: pages.length, dialogReact }
}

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
  const { components, dialogReact } = useLoaderData<typeof loader>()
  const [fw, setFramework] = useFrameworkParam()
  const links = [
    { href: `${GITHUB_URL}/issues/new`, label: 'Found a bug? Report it', icon: 'code' as const },
    {
      href: hrefOf(fw.id, 'dialog', '#metrics'),
      label: "Today's measurements",
      icon: 'list' as const,
    },
  ]
  const stats: [string, string][] = [
    [String(components), 'Components'],
    [String(frameworks.length), 'Frameworks, one core'],
    [dialogReact == null ? '[N]' : nf(dialogReact), 'Dialog tests passing in React'],
  ]
  return (
    <DocsLayout framework={fw} onFrameworkChange={setFramework} toc={TOC} links={links}>
      <div className="tp">
        <p className="u-row u-eyebrow">
          <span>Early access</span>
          <span aria-hidden="true">·</span>
          <span aria-hidden="true" className="ds-live" />
          <b>Applications open</b>
        </p>
        <h1 className="u-h1" data-size="big">
          It’s built. Help us break it.
        </h1>
        <p className="u-lead" data-wide="">
          Every component now runs in React, Vue, Svelte, Solid and Angular on one shared core.
          Before the first release we want it to fail in front of us, not in front of you: we are
          hunting bugs and measuring performance in real apps. Apply, try it early, and tell us what
          breaks.
        </p>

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
      </div>
    </DocsLayout>
  )
}
