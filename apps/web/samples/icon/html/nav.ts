import { Icon } from "@hamur/icon/html"

export default function Nav(): string {
  return `<nav>${Icon({ name: "mdi:home" })}${Icon({ name: "i-mdi-menu", mode: "css", size: 24 })}</nav>`
}
