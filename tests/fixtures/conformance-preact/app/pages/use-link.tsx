import { useHead, useLink } from "@hamur/adapter-preact"

function MyButtonLink({ to, label }: { to: string; label: string }) {
  const link = useLink(to)
  return (
    <div>
      <p>
        <a {...link.attrs}>{label}</a>
      </p>
      <p>
        <button onClick={link.navigate}>{`${label} button`}</button>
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
