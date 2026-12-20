curl -X POST "https://a.example.com/api/_cms/comments/posts?entry=hello" \
  -H "Content-Type: application/json" \
  -d '{ "name": "Ada", "text": "Nice *post*" }'
# 201 {"status":"pending"}

curl -X POST "https://a.example.com/api/_cms/comments/posts?entry=gone" \
  -H "Content-Type: application/json" \
  -d '{ "name": "Ada", "text": "Nice *post*" }'
# 404 {"message":"There is nothing here to comment on"}
