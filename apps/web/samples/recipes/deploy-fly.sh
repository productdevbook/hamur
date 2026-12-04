hamur build --docker
fly launch --no-deploy
fly volumes create data --size 1
fly secrets set HAMUR_KEY="$(hamur create-key)"
fly deploy
