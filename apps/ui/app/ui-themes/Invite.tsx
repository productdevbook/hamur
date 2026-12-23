/** `InviteCard` once the page has hydrated, in the tokens of `style`; its place is kept until then. */
import { Suspense, lazy, type CSSProperties } from 'react'
import { useHydrated } from '@hamur/adapter-react'
import '../lib/ui-tailwind.css'

const InviteCard = lazy(() => import('./InviteCard'))

export function Invite({ style }: { style?: CSSProperties }) {
  const hydrated = useHydrated()
  return (
    <div className="ui-surface ui-invite" style={style}>
      {hydrated && (
        <Suspense fallback={null}>
          <InviteCard />
        </Suspense>
      )}
    </div>
  )
}
