/** `/privacy`: what the site stores, in plain words, and the terms (`#terms`). No date. */
import { useHead } from '@hamur/adapter-react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { Section, TocCase, Wall } from '../components/parts'
import { Article, Shell, type TocItem } from '../components/Shell'

const DESCRIPTION = 'What the site stores when you apply for early access, and the terms.'

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: 'Privacy and terms', text: DESCRIPTION } }

const TOC: TocItem[] = [
  { id: 'stored', label: 'What we store' },
  { id: 'use', label: 'How we use it' },
  { id: 'delete', label: 'Changing or deleting it' },
  { id: 'terms', label: 'Terms' },
]

const LINKS = [
  { href: '/apply', label: 'Early access' },
  { href: `${GITHUB_URL}/issues/new`, label: 'Open an issue' },
]

export default function Privacy() {
  useHead({
    title: 'Privacy and terms',
    meta: [{ name: 'description', content: DESCRIPTION }],
  })
  return (
    <Shell area="site">
      <Wall
        title="What we keep"
        lead="Only what you type into the early access form. The site sets no cookies, stores no IP address and never sells an email."
      >
        <TocCase items={TOC} />
      </Wall>
      <Article toc={TOC} links={LINKS}>
        <Section id="stored" title="What we store">
          <p>There is no account and no sign-in. We store only what you type into a form here:</p>
          <ul>
            <li>
              <strong>An application</strong>: your email, the frameworks you picked, your GitHub
              username if you gave it, whether you agreed to emails, and when you applied.
            </li>
            <li>
              <strong>For rate limits</strong>: a one-way hash of your IP address with each form you
              send, so one address cannot flood the form. The address itself is not stored.
            </li>
          </ul>
          <p>
            We count visits with Yuva Analytics, which stores nothing on your device and keeps no
            address.
          </p>
        </Section>
        <Section id="use" title="How we use it">
          <p>
            Applications decide who gets early access first. If you agreed, we write to your email
            when components open up for your frameworks; reply to any of those emails and we stop.
            With a GitHub username we may invite you to the repository. Emails are never shown to
            anyone else and never sold or shared.
          </p>
        </Section>
        <Section id="delete" title="Changing or deleting it">
          <p>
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
          <p>This is an early preview, provided as it is. It can change or stop at any time.</p>
        </Section>
      </Article>
    </Shell>
  )
}
