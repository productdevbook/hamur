import { useMultipartUpload } from "@hamur/blob/client"

const upload = useMultipartUpload("/upload", { concurrency: 3 })

export async function send(file: File, onPercent: (percent: number) => void) {
  const { completed, abort } = upload(file, {
    onProgress: (sent, total) => onPercent(Math.round((sent / total) * 100)),
  })
  return { object: await completed, abort }
}
