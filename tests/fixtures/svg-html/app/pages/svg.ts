import Evil from "../evil.svg?component"
import Logo from "../logo.svg?component"

export default function Svg(): string {
  return `<main><h1>SVG</h1>${Logo({ class: "logo", title: "Hamur" })}${Logo({ class: "logo" })}${Evil({ class: "evil" })}</main>`
}
