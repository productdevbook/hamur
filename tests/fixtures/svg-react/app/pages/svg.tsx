import Evil from "../evil.svg?component"
import Logo from "../logo.svg?component"

export default function Svg() {
  return (
    <main>
      <h1>SVG</h1>
      <Logo className="logo" title="Hamur" />
      <Logo className="logo" />
      <Evil className="evil" />
    </main>
  )
}
