import ClientMap from "../components/Map.client.tsx"

export default function Refs() {
  return (
    <main>
      <h1>Refs</h1>
      <ClientMap
        ref={(element) => {
          if (element) element.dataset.refd = "yes"
        }}
      />
    </main>
  )
}
