import { Img, Picture } from "@hamur/image/preact"

export default function Image() {
  return (
    <main>
      <h1>Image</h1>
      <Img src="/hero.png" alt="A gradient" width={320} height={180} sizes="100vw md:50vw" />
      <Picture src="/hero.png" alt="The same gradient as a picture" width={320} height={180} format={["webp"]} />
    </main>
  )
}
