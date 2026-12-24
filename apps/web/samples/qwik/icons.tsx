import { component$ } from "@qwik.dev/core"
import { Icon } from "@hamur/icon/qwik"

export default component$(() => (
  <nav>
    <Icon name="mdi:home" />
    <Icon name="i-mdi-menu" mode="css" size={24} />
    <Icon name="logo" title="Hamur" class="logo" />
    <span class="i-mdi-account" />
  </nav>
))
