import { Form } from "@hamur/adapter-react"

export default function SearchForm() {
  return (
    <Form action="/products" replace scroll={false} keepFocus>
      <input type="search" name="q" aria-label="Search products" />
      <button>Search</button>
    </Form>
  )
}
