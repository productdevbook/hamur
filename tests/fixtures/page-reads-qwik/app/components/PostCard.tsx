import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"

export default component$((props: { post: { title: string; view: string } }) => {
  return (
    <main>
      <h1>{props.post.title}</h1>
      <p>{`View: ${props.post.view}`}</p>
      <Link to="/cards/second">Second card</Link>
    </main>
  )
})
