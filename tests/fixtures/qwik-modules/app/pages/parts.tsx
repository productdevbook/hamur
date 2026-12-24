import { component$ } from "@qwik.dev/core"
import { Icon } from "@hamur/icon/qwik"
import { Img, Picture } from "@hamur/image/qwik"

export default component$(() => (
  <main>
    <Img src="/a.png" width={300} sizes="sm:100vw md:50vw" alt="" preload />
    <Picture src="/a.png" width={300} format="webp" alt="picture" />
    <Img
      src="/a.png"
      width={300}
      alt="custom"
      custom$={(state) => (
        <figure data-loaded={String(state.isLoaded)}>
          <img {...state.imgAttrs} />
        </figure>
      )}
    />
    <Icon name="test:dot" />
    <Icon name="test:dot" mode="css" size={24} />
    <Icon name="test:dot" customize$={(body: string) => body.replace('r="6"', 'r="3"')} class="small" />
  </main>
))
