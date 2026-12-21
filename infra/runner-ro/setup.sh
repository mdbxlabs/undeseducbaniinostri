#!/usr/bin/env bash
# Instalează un runner GitHub Actions pe un VPS din România (Ubuntu 24.04 LTS).
#
# Folosire (ca root, pe serverul nou):
#   export GH_REPO=mdbxlabs/undeseducbaniinostri
#   export GH_RUNNER_TOKEN=...   # GitHub → Settings → Actions → Runners → New self-hosted runner
#   bash setup.sh
#
# Ce face: utilizator dedicat fără drepturi de administrator, firewall (SSH, 80, 443),
# actualizări automate de securitate, runner verificat prin SHA-256, serviciu systemd,
# test de conectivitate către sursele românești. Porturile 80/443 rămân pentru site (Dokploy).
set -euo pipefail

RUNNER_VERSION="${RUNNER_VERSION:-2.338.2}"
RUNNER_USER="runner"
RUNNER_DIR="/opt/actions-runner"
LABELS="ro,linux,x64"
: "${GH_REPO:?Setează GH_REPO (ex. mdbxlabs/undeseducbaniinostri)}"
: "${GH_RUNNER_TOKEN:?Setează GH_RUNNER_TOKEN (token de înregistrare, valabil o oră)}"

if [ "$(id -u)" -ne 0 ]; then
  echo "Rulează ca root." >&2
  exit 1
fi

echo "==> Pachete de bază și actualizări automate"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get upgrade -yq
apt-get install -yq curl git jq tar unzip ca-certificates ufw unattended-upgrades \
  build-essential python3 python3-venv libicu-dev
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> Firewall: intrare SSH, 80 și 443 (site-ul din Dokploy); ieșire liberă"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
# Același server găzduiește site-ul (Traefik din Dokploy): fără aceste reguli site-ul cade.
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "==> SSH doar cu cheie (dacă există deja o cheie autorizată pentru root)"
if [ -s /root/.ssh/authorized_keys ]; then
  sed -i 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/' /etc/ssh/sshd_config
  systemctl reload ssh || systemctl reload sshd || true
else
  echo "ATENȚIE: nu există cheie SSH pentru root; parola rămâne activă. Adaugă o cheie și rulează din nou."
fi

echo "==> Utilizator dedicat: $RUNNER_USER (fără sudo)"
id "$RUNNER_USER" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$RUNNER_USER"

echo "==> Descarc runner-ul v$RUNNER_VERSION și verific SHA-256"
asset="actions-runner-linux-x64-${RUNNER_VERSION}.tar.gz"
expected=$(curl -fsSL "https://api.github.com/repos/actions/runner/releases/tags/v${RUNNER_VERSION}" |
  jq -r --arg n "$asset" '.assets[] | select(.name == $n) | .digest' | sed 's/^sha256://')
if [ -z "$expected" ] || [ "$expected" = "null" ]; then
  echo "Nu am găsit sumele de control pentru $asset; opresc instalarea." >&2
  exit 1
fi
mkdir -p "$RUNNER_DIR"
curl -fsSL -o "/tmp/$asset" \
  "https://github.com/actions/runner/releases/download/v${RUNNER_VERSION}/${asset}"
echo "${expected}  /tmp/${asset}" | sha256sum -c -
tar -xzf "/tmp/$asset" -C "$RUNNER_DIR"
chown -R "$RUNNER_USER:$RUNNER_USER" "$RUNNER_DIR"
"$RUNNER_DIR/bin/installdependencies.sh"

echo "==> Înregistrez runner-ul în $GH_REPO cu etichetele: $LABELS"
# config.sh își verifică bibliotecile cu căi relative (./bin/...): trebuie pornit din dosarul lui.
cd "$RUNNER_DIR"
# Tokenul copiat din pagină vine uneori cu spații sau un rând nou: le scoatem.
GH_RUNNER_TOKEN=$(printf %s "$GH_RUNNER_TOKEN" | tr -d '[:space:]')
sudo -u "$RUNNER_USER" ./config.sh --unattended \
  --url "https://github.com/${GH_REPO}" --token "$GH_RUNNER_TOKEN" \
  --name "ro-$(hostname -s)" --labels "$LABELS" --work _work --replace

echo "==> Serviciu systemd"
./svc.sh install "$RUNNER_USER"
./svc.sh start

echo "==> Test de conectivitate către sursele românești"
for url in https://legislatie.just.ro/ https://www.cdep.ro/ https://data.gov.ro/ \
  https://www.ccr.ro/ https://www.senat.ro/ https://mfinante.gov.ro/; do
  code=$(curl -s -o /dev/null -m 20 -w '%{http_code}' "$url" || echo "000")
  printf '  %-32s %s\n' "$url" "$code"
done
if curl -6 -s -o /dev/null -m 10 https://www.ccr.ro/; then
  echo "  IPv6: funcționează (necesar pentru ccr.ro)"
else
  echo "  IPv6: NU funcționează — cere furnizorului o adresă IPv6 (ccr.ro are doar IPv6)"
fi

echo
echo "Gata. Runner-ul apare în GitHub → Settings → Actions → Runners cu eticheta „ro”."
