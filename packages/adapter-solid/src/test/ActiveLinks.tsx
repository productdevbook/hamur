import { Link } from "../index.ts"

export default function ActiveLinks() {
  return (
    <div>
      <Link to="/about" class="nav">
        A
      </Link>
      <Link to="/">B</Link>
      <Link to="/nested">C</Link>
      <Link to="/about?c=1" activeClass="on" exactActiveClass="here" ariaCurrentValue="step">
        D
      </Link>
      <Link to="https://example.com/about">E</Link>
      <Link to="/about?c=1#f" aria-current="location">
        F
      </Link>
      <Link to="/about?c=2">G</Link>
    </div>
  )
}
