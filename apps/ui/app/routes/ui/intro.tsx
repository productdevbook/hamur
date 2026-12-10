/**
 * `/ui/introduction` (10 · Docs): the Introduction. What an app copies and what stays in npm,
 * how the registry relates to shadcn/ui, and the credit: a short paragraph, with
 * `packages/ui/NOTICE`'s text behind "Show full notice".
 */
import { Collapsible } from '@hamur/ui-react/collapsible'
import { useState } from 'react'
import { useLoaderData } from 'react-router'
import { GITHUB_URL } from '../../../../ui-showcase/src/layout'
import { UiLayout, UiSection } from '../../components/UiLayout'
import { named } from '../../lib/live'
import { noticeText, uiItems } from '../../lib/ui-registry.server'

export async function loader() {
  return { notice: noticeText(), count: uiItems().length }
}

export const meta = () => [
  { title: 'Introduction · UI · hamur' },
  { name: 'robots', content: 'noindex' },
]

export default function UiIntro() {
  const { notice, count } = useLoaderData<typeof loader>()
  const [noticeOpen, setNoticeOpen] = useState(false)
  return (
    <UiLayout
      section="Getting started"
      title="Introduction"
      lead="Styled components you copy into your app, on the same headless parts in React, Vue, Svelte, Angular and Solid."
      toc={[
        { id: 'what', label: 'What you copy' },
        { id: 'shadcn', label: 'shadcn/ui' },
        { id: 'credit', label: 'Credit and license' },
      ]}
    >
      {() => (
        <>
          <UiSection id="what" title="What you copy">
            <p className="u-p">
              Behavior lives in the npm package of your framework: focus, keyboard, ARIA, state and
              positioning are the headless parts this site documents under Components. The styled
              layer adds only markup and classes. Each component is a small file per part that
              renders a headless part with Tailwind CSS classes and a <code>data-slot</code>, and
              you copy it into your app, where it is yours to change.
            </p>
            <p className="u-p">
              An update to behavior arrives with <code>npm update</code>. An update to a copied file
              comes from the registry: every file names its item and version in a comment, so the
              version you started from is known after you edit it.
            </p>
            <p className="u-p">
              {count} components are in the registry now; <a href="/ui/components">Components</a>{' '}
              lists them with their frameworks and the ones still to come.
            </p>
          </UiSection>
          <UiSection id="shadcn" title="shadcn/ui">
            <p className="u-p">
              The components, their file names, variants and theme tokens follow shadcn/ui, its Base
              UI style in particular, so an app that ran <code>shadcn init</code> renders them
              unchanged and its CLI installs them: <code>npx shadcn add</code> takes an item&apos;s
              URL from this registry. A SvelteKit app uses shadcn-svelte&apos;s CLI. See{' '}
              <a href="/ui/installation">Installation</a>.
            </p>
            <p className="u-p">This project is not affiliated with or endorsed by shadcn or MUI.</p>
          </UiSection>
          <UiSection id="credit" title="Credit and license">
            <p className="u-p">
              The styled layer is MIT licensed and a port of{' '}
              <a href="https://github.com/mui/base-ui" rel="noreferrer">
                Base UI
              </a>
              , and its token names and values, class strings and component names are adapted from{' '}
              <a href="https://github.com/shadcn-ui/ui" rel="noreferrer">
                shadcn/ui
              </a>
              , MIT licensed too. Its{' '}
              <a href={`${GITHUB_URL}/blob/HEAD/packages/ui/NOTICE`} rel="noreferrer">
                NOTICE
              </a>{' '}
              has the full credit and shadcn/ui&apos;s license.
            </p>
            <Collapsible.Root open={noticeOpen} onOpenChange={setNoticeOpen} className="u-box">
              <div className="u-row cp-clamp-foot ui-notice-foot">
                <Collapsible.Trigger
                  className="u-btn"
                  data-variant="ghost"
                  data-ui-notice-toggle=""
                >
                  {noticeOpen ? 'Hide full notice' : 'Show full notice'}
                </Collapsible.Trigger>
              </div>
              <Collapsible.Panel>
                <pre className="ui-notice" data-ui-notice="">
                  {named(notice)}
                </pre>
              </Collapsible.Panel>
            </Collapsible.Root>
          </UiSection>
        </>
      )}
    </UiLayout>
  )
}
