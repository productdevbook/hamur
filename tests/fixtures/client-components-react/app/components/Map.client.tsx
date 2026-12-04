import type { Ref } from "react"

export default function Map({ ref }: { ref?: Ref<HTMLParagraphElement> }) {
  return (
    <p id="map" ref={ref}>
      HAMUR_MAP_MARKER_924
    </p>
  )
}
