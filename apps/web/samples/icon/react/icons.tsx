import { Icon } from "@hamur/icon/react"

export default function Nav() {
  return (
    <nav>
      <Icon name="mdi:home" />
      <Icon name="i-mdi-menu" mode="css" size={24} />
      <Icon name="logo" title="Hamur" className="logo" />
      <span className="i-mdi-account" />
    </nav>
  )
}
