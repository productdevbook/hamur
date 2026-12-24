import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"
import { Icon } from "@hamur/icon/qwik"
import { Img } from "@hamur/image/qwik"
import { defineOgImage } from "@hamur/og-image/qwik"
import type { OgTemplates } from "@hamur/og-image/template"

export default component$(() => {
  defineOgImage({ template: "Post", props: { title: "A <b>" } })
  const card: OgTemplates["Card"] = { title: "Card" }
  return (
    <main data-card={card.title}>
      <h1>Other</h1>
      <Img id="plain" src="/a.png" width={64} alt="Plain" loading="eager" />
      <Icon name="test:dot" title="Dot" />
      <Link to="/">Home page</Link>
    </main>
  )
})
