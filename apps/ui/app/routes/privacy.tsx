/**
 * `/privacy` (the Privacy board of 2026-11-05) in the docs shell: what the site stores, in plain
 * words, and the terms (`#terms`). The text is the showcase's `src/pages/privacy.ts`, which
 * described the same worker and the same forms, without the name vote; the board gives the
 * layout, the three facts and the rail. No date.
 */
import type { ReactNode } from 'react'
import { DocsLayout, useFrameworkParam, type TocItem } from '../components/DocsLayout'
import '../lib/info-pages.css'

const DESCRIPTION = 'What the site stores when you apply for early access, and the terms.'

export const meta = () => [
  { title: 'Privacy and terms · hamur' },
  { name: 'description', content: DESCRIPTION },
]

/** What the page shares when its link is posted (`root.tsx`). */
export const handle = { share: { title: 'Privacy and terms', text: DESCRIPTION } }

const TOC: TocItem[] = [
  { id: 'stored', label: 'What we store' },
  { id: 'use', label: 'How we use it' },
  { id: 'delete', label: 'Changing or deleting it' },
  { id: 'terms', label: 'Terms' },
]

const FACTS: [string, string][] = [
  ['No cookies', 'the site sets none'],
  ['No IP stored', 'only a one-way hash'],
  ['Never sold', 'emails stay private'],
]

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} data-ip-section={id}>
      <h2 id={id} className="u-h2">
        {title}
      </h2>
      {children}
    </section>
  )
}

export default function Privacy() {
  const [fw, setFramework] = useFrameworkParam()
  return (
    <DocsLayout framework={fw} onFrameworkChange={setFramework} toc={TOC}>
      <div className="ip-prose">
        <p className="u-row u-eyebrow">
          Privacy <span aria-hidden="true">·</span> Terms
        </p>
        <h1 className="u-h1" data-size="big">
          What we keep.
        </h1>
        <dl className="u-card u-stats u-mt ip-facts" data-stack="">
          {FACTS.map(([fact, detail]) => (
            <div key={fact} className="u-stat">
              <dt>{fact}</dt>
              <dd className="u-stat-k">{detail}</dd>
            </div>
          ))}
        </dl>

        <Section id="stored" title="What we store">
          <p className="ip-p">
            There is no account and no sign-in. We store only what you type into a form here:
          </p>
          <ul className="u-list ip-stored">
            <li>
              <strong>An application</strong>: your email, the frameworks you picked, your GitHub
              username if you gave it, whether you agreed to emails, and when you applied.
            </li>
            <li>
              <strong>For rate limits</strong>: a one-way hash of your IP address with each form you
              send, so one address cannot flood the form. The address itself is not stored.
            </li>
          </ul>
          <p className="ip-note">
            We count visits with Yuva Analytics, which stores nothing on your device and keeps no
            address.
          </p>
        </Section>

        <Section id="use" title="How we use it">
          <p className="ip-p">
            Applications decide who gets early access first. If you agreed, we write to your email
            when components open up for your frameworks; reply to any of those emails and we stop.
            With a GitHub username we may invite you to the repository. Emails are never shown to
            anyone else and never sold or shared.
          </p>
        </Section>

        <Section id="delete" title="Changing or deleting it">
          <p className="ip-p">
            Send the application again with the same email to change your answers. To have your
            application deleted, or a name suggestion or vote from the earlier name vote, write to
            the address in the emails we send, or open an issue at{' '}
            <a href="https://github.com/productdevbook" rel="noreferrer">
              github.com/productdevbook
            </a>{' '}
            without your email in it and we will reach out.
          </p>
        </Section>

        <Section id="terms" title="Terms">
          <p className="ip-p">
            This is an early preview, provided as it is. It can change or stop at any time, and the
            packages are not published yet.
          </p>
        </Section>
      </div>
    </DocsLayout>
  )
}
