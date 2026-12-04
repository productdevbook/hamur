import { useRoute } from "@hamur/adapter-react"

export default function PhotoModal() {
  return <div id="photo-modal">{`Photo modal ${useRoute().params.id}`}</div>
}
