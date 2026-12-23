import { frameworks } from '../../../ui-showcase/src/shared'
import { UiMount } from '../components/UiExample'

/** The same parts from the styled layer. */
export default function KitLook() {
  return (
    <div className="hm-kit ui-surface">
      {['switch', 'slider', 'dropdown-menu'].map((id) => (
        <UiMount key={id} fw={frameworks[0]} id={id} />
      ))}
    </div>
  )
}
