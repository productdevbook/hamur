/** `InviteCard` once the page has hydrated, in the tokens of `style`; its shape stands there until then. */
import type { CSSProperties } from 'react'
import { useHydrated } from '@hamur/adapter-react'
import { Wait } from '../components/Wait'
import { later } from '../lib/later'
import { invite } from '../lib/shapes/start'
import '../lib/ui-tailwind.css'

const InviteCard = later(() => import('./InviteCard'))

export function Invite({ style }: { style?: CSSProperties }) {
  const hydrated = useHydrated()
  return (
    <div className="ui-surface ui-invite" style={style}>
      <Wait shape={invite} pending={!hydrated}>
        <InviteCard />
      </Wait>
    </div>
  )
}
