import { Link, useHead, useRouter } from '@hamur/adapter-react'
import { useEffect } from 'react'
import { DocsLayout, useFrameworkParam } from '../../components/DocsLayout'
import { pages } from '../../lib/pages'

/**
 * `/docs?component=<id>&framework=<f>`, the showcase's form of a docs address: moves to
 * `/docs/<id>/`, which redirects again when the id is an example on another page.
 */
export default function DocsIndex() {
  useHead({ title: 'Docs · hamur' })
  const { navigate } = useRouter()
  const [fw, setFramework] = useFrameworkParam()
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const id = params.get('component') ?? pages[0].id
    params.delete('component')
    const search = params.size ? `?${params}` : ''
    void navigate(`/docs/${id}${search}${window.location.hash}`, { replace: true })
  }, [navigate])
  return (
    <DocsLayout framework={fw} onFrameworkChange={setFramework}>
      <p className="u-p">
        Opening the docs. <Link to={`/components?framework=${fw.id}`}>Every component</Link>
      </p>
    </DocsLayout>
  )
}
