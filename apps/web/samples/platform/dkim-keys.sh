openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out dkim.pem
openssl pkey -in dkim.pem -pubout -outform DER | openssl base64 -A
