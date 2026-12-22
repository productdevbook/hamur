import { read, useData } from '@hamur/adapter-react'
import { getBenchmarks } from '#server'
import Benchmarks from '../home/Benchmarks'

export const reads = { page: read(getBenchmarks, { lang: 'en' }) }

export default function BenchmarksPage() {
  return <Benchmarks {...useData(reads).page} />
}
