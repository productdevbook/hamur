import { useData } from "@hamur/adapter-react"

export default function Product() {
  const { name, price } = useData<{ name: string; price: number }>()
  return (
    <main>
      <h1>{name}</h1>
      <p>{`$${price}`}</p>
    </main>
  )
}
