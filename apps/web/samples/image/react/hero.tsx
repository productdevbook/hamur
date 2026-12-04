import { Img, Picture } from "@hamur/image/react"
import hero from "./hero.jpg?meta"
import blur from "./hero.jpg?placeholder"
import Logo from "./logo.svg?component"

export default function Home() {
  return (
    <main>
      <Logo className="logo" width={32} title="Hamur" />
      <Img src={hero} alt="A lake at dawn" sizes="100vw md:50vw" placeholder={blur} preload />
      <Picture src="/photos/b.png" width={600} format={["avif", "webp"]} alt="" />
      <Img src="/photos/a.jpg" preset="avatar" alt="Ada" />
    </main>
  )
}
