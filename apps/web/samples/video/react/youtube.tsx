import { Img } from "@hamur/image/react"
import { YouTubePlayer } from "@hamur/scripts/react"

export default function Talk() {
  return (
    <YouTubePlayer videoId="dQw4w9WgXcQ" title="Hamur in ten minutes" trigger="click">
      <Img
        src="/media/talk-thumb.jpg"
        width={1280}
        height={720}
        alt=""
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </YouTubePlayer>
  )
}
