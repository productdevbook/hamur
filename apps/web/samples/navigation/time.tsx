import { Time } from "@hamur/adapter-react"

export default function Post({ publishedAt }: { publishedAt: string }) {
  return (
    <p>
      <Time datetime={publishedAt} dateStyle="long" /> (
      <Time datetime={publishedAt} relative relativeInterval={30_000} />)
    </p>
  )
}
