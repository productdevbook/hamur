import { read, useData, useHead, useRouter } from '@hamur/adapter-react'
import { listComparable } from '#server'
import { useEffect } from 'react'
import { components } from '../../../../ui-showcase/src/site'
import { Article, Shell } from '../../components/Shell'

export const reads = { comparable: read(listComparable) }

/**
 * `/compare` and `/compare?component=<id>` (the showcase's form of the link) open
 * `/compare/<id>`, Dialog when none is named. The showcase compared every component; one without a
 * Compare page here (no popup) opens its docs page instead.
 */
export default function CompareIndex() {
  const { comparable } = useData(reads)
  useHead({ title: 'Compare', meta: [{ name: 'robots', content: 'noindex' }] })
  const { navigate } = useRouter()
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const id = params.get('component') ?? 'dialog'
    params.delete('component')
    const search = params.size ? `?${params}` : ''
    const known = components.some((c) => c.id === id)
    const to = comparable.includes(id)
      ? `/compare/${encodeURIComponent(id)}${search}`
      : known
        ? `/docs/${encodeURIComponent(id)}${search}`
        : `/compare/dialog${search}`
    void navigate(to, { replace: true })
  }, [navigate, comparable])
  return (
    <Shell area="components">
      <Article>
        <p className="u-lead" role="status">
          Opening <a href="/compare/dialog">Compare</a>…
        </p>
      </Article>
    </Shell>
  )
}
