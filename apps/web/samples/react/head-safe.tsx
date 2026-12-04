import { useHeadSafe } from "@hamur/adapter-react"

export default function Profile({ bio, website }: { bio: string; website: string }) {
  useHeadSafe({
    title: bio,
    meta: [{ name: "description", content: bio }],
    link: [{ rel: "me", href: website }],
  })
  return <h1>{bio}</h1>
}
