hamur build --docker
docker build -t my-app .
docker run -p 3000:3000 -e HAMUR_KEY="$HAMUR_KEY" -v my-app-data:/app/.data my-app
