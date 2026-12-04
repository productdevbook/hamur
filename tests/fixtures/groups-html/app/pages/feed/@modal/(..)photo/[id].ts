import { useRoute } from "@hamur/adapter-html"

export default function PhotoModal(): string {
  return `<div id="photo-modal">Photo modal ${useRoute().params.id}</div>`
}
