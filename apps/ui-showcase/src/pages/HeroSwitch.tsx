import { Switch } from '@hamur/ui-react/switch'

/** The home page's giant switch: the real React Switch, styled large in style.css. */
export default function HeroSwitch() {
  return (
    <Switch.Root className="hero-switch" defaultChecked aria-label="The one switch">
      <Switch.Thumb className="hero-thumb" />
    </Switch.Root>
  )
}
