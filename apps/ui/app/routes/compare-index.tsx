import { useEffect } from 'react'
import { useLoaderData, useNavigate } from 'react-router'
import { components } from '../../../ui-showcase/src/site'
import { DocsLayout, useFrameworkParam } from '../components/DocsLayout'
import { isComparable } from '../lib/comparable'
import { loadComponent } from '../lib/data'

export const meta = () => [{ title: 'Compare · hamur' }, { name: 'robots', content: 'noindex' }]

/** The components with a Compare page, read at build time. */
export async function loader() {
  const ids: string[] = []
  for (const c of components) if (isComparable(await loadComponent(c.id))) ids.push(c.id)
  return { comparable: ids }
}

/**
 * `/compare` and `/compare?component=<id>` (the showcase's form of the link) open
 * `/compare/<id>`, Dialog when none is named. The showcase compared every component; one without a
 * Compare page here (no popup, 07 · Compare page) opens its docs page instead.
 */
export default function CompareIndex() {
  const { comparable } = useLoaderData<typeof loader>()
  const [fw, setFramework] = useFrameworkParam()
  const navigate = useNavigate()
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
    <DocsLayout framework={fw} onFrameworkChange={setFramework}>
      <p className="u-lead" role="status">
        Opening <a href="/compare/dialog">Compare</a>…
      </p>
    </DocsLayout>
  )
}
