import { Link } from "@hamur/adapter-preact"

export default function PostCard(props: { post: { title: string; view: string } }) {
  return (
    <main>
      <h1>{props.post.title}</h1>
      <p>{`View: ${props.post.view}`}</p>
      <Link to="/cards/second">Second card</Link>
    </main>
  )
}
