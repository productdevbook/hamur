curl -X POST https://a.example.com/api/_cms/posts \
  -H "Authorization: Bearer $CMS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "id": "bonjour", "locale": "fr", "translationOf": "hello", "path": "/bonjour", "data": { "title": "Bonjour" } }'
# 201 {"id":"bonjour","version":1}
