hamur create-key --env
docker compose up --build --scale app=2 -d
docker compose ps
docker compose stop app
