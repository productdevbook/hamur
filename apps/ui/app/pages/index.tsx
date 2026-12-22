import { read, useData } from '@hamur/adapter-react'
import { getHome } from '#server'
import Home from '../home/Home'

export const reads = { page: read(getHome, { lang: 'en' }) }

export default function HomePage() {
  return <Home {...useData(reads).page} />
}
