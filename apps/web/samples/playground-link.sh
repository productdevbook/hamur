curl -s https://play.hamur.dev/api/share \
  -H 'content-type: application/json' \
  -d '{
    "framework": "react",
    "files": {
      "app/pages/index.tsx": "export default function Home() {\n  return <h1>Hello</h1>\n}\n"
    },
    "preview": "/"
  }'
