import { getImage } from "@hamur/image/react"

export default function Intro() {
  const poster = getImage("/media/intro-poster.jpg", { width: 1280 }).url
  return (
    <video controls preload="none" width={1280} height={720} poster={poster}>
      <source src="/media/intro.mp4" type="video/mp4" />
      <track kind="captions" src="/media/intro.en.vtt" srcLang="en" label="English" default />
    </video>
  )
}
