/** The choice of a framework as keys, on a page whose text follows it. */
import type { DocsFramework } from '../lib/web'
import { Cap } from './Cap'

export function FrameworkCaps({
  frameworks,
  current,
  onChange,
  label = 'Framework',
}: {
  frameworks: DocsFramework[]
  current: DocsFramework
  onChange: (id: string) => void
  label?: string
}) {
  return (
    <div className="dp-caps" role="group" aria-label={label}>
      {frameworks.map((f) => (
        <Cap key={f.id} aria-pressed={f.id === current.id} onClick={() => onChange(f.id)}>
          <span>{f.label}</span>
        </Cap>
      ))}
    </div>
  )
}
