curl -X POST https://a.example.com/api/_cms/forms/contact \
  -H "Content-Type: application/json" \
  -d '{ "email": "ada@example.com", "message": "Hello" }'
# 201 {"form":"contact"}

curl -X POST https://a.example.com/api/_cms/forms/contact \
  -H "Content-Type: application/json" \
  -d '{ "email": "ada@example.com" }'
# 422 {"message":"The message does not pass the form","issues":[{"message":"Required","path":["message"]}]}
