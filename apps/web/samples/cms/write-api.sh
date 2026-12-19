curl -X POST https://a.example.com/api/_cms/posts \
  -H "Authorization: Bearer $CMS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "id": "hello", "path": "/hello", "data": { "title": "Hello" } }'
# 201 {"id":"hello","version":1}

curl -X POST https://a.example.com/api/_cms/posts/hello/publish \
  -H "Authorization: Bearer $CMS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "version": 1 }'
# 200 {"version":2,"status":"published"}

curl "https://a.example.com/api/_cms/posts/hello?drafts=1" -H "Authorization: Bearer $CMS_TOKEN"
# 200 {"entry":{"id":"hello","path":"/hello","locale":"","title":"Hello"},"status":"published","version":2}
