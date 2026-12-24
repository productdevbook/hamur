export default function Post(props: { title: string }) {
  return (
    <div style={{ display: "flex", padding: "80px" }}>
      <h1>{props.title}</h1>
    </div>
  )
}
