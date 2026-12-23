import { frameworks } from '../../../ui-showcase/src/shared'
import { KitMount } from './kit'

/** The same parts from the styled layer. */
export default function KitLook() {
  return (
    <div className="hm-kit ui-surface">
      {['switch', 'slider', 'dropdown-menu'].map((id) => (
        <KitMount key={id} fw={frameworks[0]} id={id} />
      ))}
    </div>
  )
}
