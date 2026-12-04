import { Icon } from "@hamur/icon/preact"

export default function Icons() {
  return (
    <main>
      <h1>Icons</h1>
      <p>
        <Icon name="brand:logo" title="Logo" size={32} /> <Icon name="brand:star" size={32} />
      </p>
      <p>
        <Icon name="i-brand-logo" mode="css" size={32} /> <Icon name="brand:star" mode="css" size={32} />
      </p>
    </main>
  )
}
