import { createSignal, createUniqueId } from 'solid-js'

function Inner(props: { ids: string[] }) {
  const id = createUniqueId()
  props.ids.push(id)
  return <span id={id}>inner</span>
}

// Renders the same tree on the server (`server.tsx`) and the client (`client.tsx`); `ids` collects
// what `createUniqueId()` returned, in call order, on each side.
export function App(props: { ids: string[] }) {
  const id = createUniqueId()
  props.ids.push(id)
  const [count, setCount] = createSignal(0)
  return (
    <div>
      <button id={id} onClick={() => setCount(count() + 1)}>
        {count()}
      </button>
      <Inner ids={props.ids} />
      <Inner ids={props.ids} />
    </div>
  )
}
