import { component$ } from "@qwik.dev/core"
import { useDeferred, useHead } from "@hamur/adapter-qwik"

export default component$((props: { text: Promise<string> }) => {
  const text = useDeferred(props.text)
  useHead({ meta: [{ name: "k67-child", content: "set" }] })
  return <p id="k67-child">{text.value}</p>
})
