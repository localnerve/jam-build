#!/bin/sh

SCRIPT_DIR=$(cd -- "$(dirname -- "$0")" >/dev/null 2>&1 && pwd)
COMPOSE_FILE=$SCRIPT_DIR/docker-compose.yml

# insert local sql dumps into container volume (for hydration)
docker compose --file $COMPOSE_FILE run --rm restore-insert