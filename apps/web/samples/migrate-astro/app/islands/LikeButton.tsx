import { useState } from "react"

export default function LikeButton({ postId }: { postId: string }) {
  const [liked, setLiked] = useState(false)
  return (
    <button type="button" aria-label={`Like ${postId}`} onClick={() => setLiked(!liked)}>
      {liked ? "Liked" : "Like"}
    </button>
  )
}
