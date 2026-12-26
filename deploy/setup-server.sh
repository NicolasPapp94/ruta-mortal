#!/usr/bin/env bash
# Prepara el servidor de Oracle Cloud (Ubuntu u Oracle Linux) para correr Ruta Mortal.
# Se corre UNA sola vez. Lo hace solo scripts/deploy.ps1 -Setup, o a mano:
#   scp deploy/setup-server.sh ubuntu@IP:  &&  ssh ubuntu@IP bash setup-server.sh
set -euo pipefail

APP_DIR=${APP_DIR:-/opt/ruta-mortal}
. /etc/os-release
echo "==> Sistema: ${PRETTY_NAME}"

if ! command -v docker >/dev/null 2>&1; then
  echo "==> Instalando Docker"
  if [[ "${ID}" == "ubuntu" || "${ID}" == "debian" ]]; then
    sudo apt-get update -y
    sudo apt-get install -y ca-certificates curl rsync
    curl -fsSL https://get.docker.com | sudo sh
  else
    # Oracle Linux / RHEL / Rocky
    sudo dnf install -y dnf-plugins-core rsync
    sudo dnf config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
    sudo dnf install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
  fi
  sudo systemctl enable --now docker
fi
command -v rsync >/dev/null 2>&1 || { sudo apt-get install -y rsync 2>/dev/null || sudo dnf install -y rsync; }
sudo usermod -aG docker "${USER}" || true

# Las imágenes de Oracle traen el firewall del sistema cerrado (sólo SSH).
echo "==> Abriendo puertos 80 y 443 en el firewall del sistema"
if command -v firewall-cmd >/dev/null 2>&1 && sudo firewall-cmd --state >/dev/null 2>&1; then
  sudo firewall-cmd --permanent --add-service=http --add-service=https
  sudo firewall-cmd --reload
elif command -v iptables >/dev/null 2>&1; then
  for port in 80 443; do
    sudo iptables -C INPUT -p tcp --dport "${port}" -j ACCEPT 2>/dev/null \
      || sudo iptables -I INPUT 1 -p tcp --dport "${port}" -j ACCEPT
  done
  if command -v netfilter-persistent >/dev/null 2>&1; then
    sudo netfilter-persistent save
  fi
fi

sudo mkdir -p "${APP_DIR}"
sudo chown "${USER}:${USER}" "${APP_DIR}"

echo
echo "==> Servidor listo."
echo "    Falta un paso en la consola web de Oracle Cloud: en la VCN de la instancia,"
echo "    Security List -> Add Ingress Rules: TCP puertos 80 y 443 desde 0.0.0.0/0"
