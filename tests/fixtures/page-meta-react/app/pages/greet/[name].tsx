export const meta = { props: true }

export default function Greet({ name }: { name: string }) {
  return <h1>Hello {name}</h1>
}
