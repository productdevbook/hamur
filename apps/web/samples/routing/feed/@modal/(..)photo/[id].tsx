import { useRoute } from "@hamur/adapter-react"

export default function PhotoModal() {
  return <dialog open>{`Photo ${String(useRoute().params.id)}`}</dialog>
}
