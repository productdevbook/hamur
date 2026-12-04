import { useRef, useState } from "react"

/** Two seconds of a quiet 8-bit tone as a WAV blob, so the fixture plays audio without a file. */
function tone(): string {
  const rate = 8000
  const samples = rate * 2
  const view = new DataView(new ArrayBuffer(44 + samples))
  const text = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i))
  }
  text(0, "RIFF")
  view.setUint32(4, 36 + samples, true)
  text(8, "WAVE")
  text(12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate, true)
  view.setUint16(32, 1, true)
  view.setUint16(34, 8, true)
  text(36, "data")
  view.setUint32(40, samples, true)
  for (let i = 0; i < samples; i++) view.setUint8(44 + i, 128 + Math.round(16 * Math.sin(i / 4)))
  return URL.createObjectURL(new Blob([view.buffer], { type: "audio/wav" }))
}

export default function Player({ title }: { title: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [plays, setPlays] = useState(0)
  const play = () => {
    const element = audio.current
    if (!element) return
    element.muted = true
    if (!element.src) element.src = tone()
    void element.play()
    setPlays(plays + 1)
  }
  return (
    <div>
      <audio id="audio" ref={audio} loop />
      <button type="button" id="play" onClick={play}>
        {`${title} ${plays}`}
      </button>
    </div>
  )
}
