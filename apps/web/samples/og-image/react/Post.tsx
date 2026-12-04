export default function Post(props: { title: string; author?: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        padding: 72,
        background: "#0b1020",
        color: "#fff",
        fontFamily: "Inter, sans-serif",
      }}
    >
      <h1 style={{ fontSize: 72, margin: 0 }}>{props.title}</h1>
      {props.author ? <p style={{ fontSize: 32 }}>{props.author}</p> : null}
    </div>
  )
}
