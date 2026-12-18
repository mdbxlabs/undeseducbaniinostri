#!/usr/bin/env bash
# Instalează uneltele pentru corecții automate pe serverul din România (utilizatorul runner).
#
# Folosire (ca root, o singură dată, după setup.sh):
#   bash infra/runner-ro/setup-corectii.sh
#
# Ce face: Node.js 22 din depozitul oficial Node, Claude Code într-un prefix al utilizatorului
# „runner” (fără sudo, fără acces global) și un test că binarul pornește.
# Ce NU face: autentificarea. Autentificarea o faci tu, o dată, cu abonamentul tău:
#   sudo -iu runner
#   claude          # apoi /login și alegi contul cu abonament; la final /exit
# Datele de acces rămân doar în /home/runner/.claude, nu în GitHub și nu în depozit.
set -euo pipefail

RUNNER_USER="runner"
NODE_MAJOR="${NODE_MAJOR:-22}"
PREFIX="/home/${RUNNER_USER}/.local"

if [ "$(id -u)" -ne 0 ]; then
  echo "Rulează ca root." >&2
  exit 1
fi
id "$RUNNER_USER" >/dev/null 2>&1 || { echo "Utilizatorul $RUNNER_USER nu există; rulează întâi setup.sh." >&2; exit 1; }

echo "==> Node.js $NODE_MAJOR (depozitul oficial NodeSource, cheie verificată de apt)"
if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt "$NODE_MAJOR" ]; then
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key |
    gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_${NODE_MAJOR}.x nodistro main" \
    >/etc/apt/sources.list.d/nodesource.list
  apt-get update -q
  apt-get install -yq nodejs
fi
node --version

echo "==> Claude Code în $PREFIX (npm, fără sudo)"
sudo -u "$RUNNER_USER" -H bash -c "
  set -euo pipefail
  mkdir -p '$PREFIX'
  npm config set prefix '$PREFIX'
  npm install -g @anthropic-ai/claude-code
  '$PREFIX/bin/claude' --version
"

echo "==> PATH pentru serviciul runner-ului"
envfile="/opt/actions-runner/.path"
echo "${PREFIX}/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" >"$envfile"
chown "$RUNNER_USER:$RUNNER_USER" "$envfile"
systemctl list-units --type=service --no-legend 'actions.runner.*' | awk '{print $1}' | while read -r svc; do
  systemctl restart "$svc"
done

echo
echo "Gata. Mai ai de făcut un singur lucru, tu: autentificarea cu abonamentul."
echo "  sudo -iu runner      # apoi: claude  →  /login  →  /exit"
echo "Fără autentificare, workflow-ul Agentul Claude lasă un comentariu pe problemă și se oprește."
