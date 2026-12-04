export default function Welcome(props: { name: string }) {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", padding: "24px" }}>
      <h1 style={{ fontSize: "20px" }}>Welcome, {props.name}</h1>
      <p>
        <a href="/dashboard">Open your dashboard</a>
      </p>
    </div>
  )
}
