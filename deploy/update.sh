#!/usr/bin/env bash
# Corre en el servidor después de subir el código: reconstruye y reinicia los contenedores.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .env ] || cp .env.example .env

echo "==> Construyendo y levantando contenedores"
sudo docker compose up -d --build --remove-orphans
sudo docker image prune -f >/dev/null

echo "==> Esperando que el juego responda"
for i in $(seq 1 20); do
  if sudo docker compose exec -T game wget -qO- http://127.0.0.1:3000/health >/dev/null 2>&1; then
    sudo docker compose ps
    echo "==> Deploy OK"
    exit 0
  fi
  sleep 1
done
echo "!! El juego no respondió. Últimos logs:"
sudo docker compose logs --tail=50 game
exit 1
