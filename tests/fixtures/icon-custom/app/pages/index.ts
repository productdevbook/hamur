import { Icon } from "@hamur/icon/html"

export default function Home(): string {
  return `<main>${Icon({ name: "brand:logo" })}${Icon({ name: "brand:evil" })}${Icon({ name: "social:deep-y" })}${Icon({ name: "brand:added" })}</main>`
}
