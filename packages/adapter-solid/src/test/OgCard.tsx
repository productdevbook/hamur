export default function OgCard(props: { title: string }) {
  return (
    <div style={{ display: "flex", color: "#fff" }}>
      <h1>{props.title}</h1>
    </div>
  )
}
