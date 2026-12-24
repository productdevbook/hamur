import { component$ } from "@qwik.dev/core"
import { Img, Picture } from "@hamur/image/qwik"

export default component$(() => (
  <main>
    <Img src="/photos/a.jpg" alt="A lake at dawn" width={1200} height={800} sizes="100vw md:50vw" preload />
    <Picture src="/photos/b.png" width={600} format={["avif", "webp"]} alt="" />
    <Img src="/photos/a.jpg" preset="avatar" alt="Ada" />
  </main>
))
