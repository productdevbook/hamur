import { CrispFacade, GoogleMaps, YouTubePlayer } from "@hamur/scripts/react"

export default function Page() {
  return (
    <>
      <YouTubePlayer videoId="dQw4w9WgXcQ" title="Demo" />
      <GoogleMaps
        apiKey="<key>"
        center={{ lat: 41.0082, lng: 28.9784 }}
        zoom={12}
        trigger="visible"
        loading={<p>Loading the map</p>}
      />
      <CrispFacade websiteId="00000000-0000-4000-8000-000000000000" />
    </>
  )
}
