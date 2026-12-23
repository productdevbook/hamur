import { useError, useHead, useRoute } from '@hamur/adapter-react'
import { Button } from '@hamur/ui-react/button'
import { GITHUB_URL } from '../../ui-showcase/src/layout'
import { useFrameworkParam } from './components/links'
import { Wall } from './components/parts'
import { Article, Shell } from './components/Shell'

/** A failed page: the 404 page's look, with a reload button. */
export default function ErrorPage() {
  const status = useError()?.status ?? 500
  const [fw, setFramework] = useFrameworkParam()
  const { path } = useRoute()
  const title = `Something went wrong: ${path}`
  useHead({ title: 'Something went wrong', meta: [{ name: 'robots', content: 'noindex' }] })
  return (
    <Shell area="site" framework={[fw, setFramework]}>
      <Wall
        title={<>Something went wrong.</>}
        lead={
          <>
            The page could not load. Reload it, or start again from{' '}
            <a href={`/?framework=${fw.id}`}>Home</a>.
          </>
        }
      />
      <Article
        links={[
          {
            href: `${GITHUB_URL}/issues/new?title=${encodeURIComponent(title)}`,
            label: 'Report an issue',
          },
        ]}
      >
        <p className="u-row u-actions">
          <Button className="u-btn" data-size="lg" onClick={() => window.location.reload()}>
            Reload the page
          </Button>
        </p>
      </Article>
    </Shell>
  )
}
