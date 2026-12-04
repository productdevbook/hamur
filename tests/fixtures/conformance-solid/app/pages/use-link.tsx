import { useHead, useLink } from "@hamur/adapter-solid"

function MyButtonLink(props: { to: string; label: string }) {
  const link = useLink(() => props.to)
  return (
    <div>
      <p>
        <a {...link().attrs}>{props.label}</a>
      </p>
      <p>
        <button onClick={(event) => link().navigate(event)}>{`${props.label} button`}</button>
      </p>
    </div>
  )
}

export default function UseLink() {
  useHead({ title: "Use link", titleTemplate: "%s · Conformance" })
  return (
    <main>
      <h1>Use link</h1>
      <MyButtonLink to="/use-link" label="Self" />
      <MyButtonLink to="/about" label="Away" />
    </main>
  )
}
