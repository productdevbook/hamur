"use client"

import Link from "next/link"
import { useState } from "react"

export default function Header() {
  const [count, setCount] = useState(0)
  return (
    <header>
      <nav>
        <Link href="/">Home</Link> <Link href="/posts">Posts</Link>
      </nav>
      <button type="button" onClick={() => setCount(count + 1)}>
        Layout count {count}
      </button>
    </header>
  )
}
