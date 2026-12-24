import { $, component$, useSignal } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"
import { Icon } from "@hamur/icon/qwik"
import { Img } from "@hamur/image/qwik"

const BLUR = "data:image/gif;base64,R0lGODlhAQABAAAAACw="

export default component$(() => {
  const loads = useSignal(0)
  return (
    <main>
      <h1>Home</h1>
      <Img id="plain" src="/a.png" width={64} alt="Plain" loading="eager" />
      <Img
        id="watched"
        src="/a.png"
        width={32}
        alt="Watched"
        loading="eager"
        placeholder={BLUR}
        onLoad$={$(() => {
          loads.value++
        })}
      />
      <p id="loads">Loads: {loads.value}</p>
      <Icon name="test:dot" title="Dot" />
      <Link to="/other">Other page</Link>
    </main>
  )
})
