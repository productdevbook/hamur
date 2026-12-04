import { transitionName } from "@hamur/adapter-react"

export function LampImage() {
  return <img src="/lamp.jpg" alt="Lamp" {...transitionName("lamp")} />
}
