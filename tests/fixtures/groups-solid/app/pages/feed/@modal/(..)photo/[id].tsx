import { useRoute } from "@hamur/adapter-solid"

export default function PhotoModal() {
  const route = useRoute()
  return <div id="photo-modal">{`Photo modal ${route().params.id}`}</div>
}
