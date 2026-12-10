import { useError, useHead, useRoute } from '@hamur/adapter-react'
import { Button } from '@hamur/ui-react/button'
import { GITHUB_URL } from '../../ui-showcase/src/layout'
import { DocsLayout, useFrameworkParam } from './components/DocsLayout'

/** A failed page: the 404 page's look, with a reload button. */
export default function ErrorPage() {
  const status = useError()?.status ?? 500
  const [fw, setFramework] = useFrameworkParam()
  const { path } = useRoute()
  const title = `Something went wrong: ${path}`
  useHead({ title: 'Something went wrong · hamur', meta: [{ name: 'robots', content: 'noindex' }] })
  return (
    <DocsLayout
      framework={fw}
      onFrameworkChange={setFramework}
      links={[
        {
          href: `${GITHUB_URL}/issues/new?title=${encodeURIComponent(title)}`,
          label: 'Report an issue',
          icon: 'issue',
        },
      ]}
    >
      <p className="u-row u-eyebrow">
        Error {status} <span aria-hidden="true">·</span> <b>Something went wrong</b>
      </p>
      <h1 className="u-h1" data-size="big">
        Something went wrong.
      </h1>
      <p className="u-lead" data-wide="">
        The page could not load. Reload it, or start again from{' '}
        <a href={`/?framework=${fw.id}`}>Home</a>.
      </p>
      <p className="u-row u-actions">
        <Button className="u-btn" data-size="lg" onClick={() => window.location.reload()}>
          Reload the page
        </Button>
      </p>
    </DocsLayout>
  )
}
