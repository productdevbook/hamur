import { Img } from "@hamur/image/react"

export default function Home() {
  return (
    <main>
      <Img src="/a.jpg" alt="" preset="avatar" />
      <Img src="/a.jpg" alt="" preset="avatar" width={128} height={128} />
    </main>
  )
}
