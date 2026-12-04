import { useNavigation } from "@hamur/adapter-html"

export default function SlowPending(): string {
  return `<p>Loading ${useNavigation().to ?? ""}</p>`
}
