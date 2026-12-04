curl -X POST https://example.com/_hamur/revalidate \
  -H "Authorization: Bearer $HAMUR_REVALIDATE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "tags": ["posts"], "paths": ["/blog/a", { "path": "/blog", "type": "layout" }] }'
