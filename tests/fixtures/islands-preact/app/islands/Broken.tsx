export default function Broken(props: { label: string }): never {
  throw new Error(`island ${props.label}`)
}
