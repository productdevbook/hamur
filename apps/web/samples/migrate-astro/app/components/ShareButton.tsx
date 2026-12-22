import { useHead } from "@hamur/adapter-react"
import share from "./share.ts?script"

export default function ShareButton({ url }: { url: string }) {
  useHead({ script: [share] })
  return (
    <button type="button" data-share={url}>
      Share
    </button>
  )
}
