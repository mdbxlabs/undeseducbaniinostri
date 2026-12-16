#!/usr/bin/env bash
# Publică un director pe ramura `date` (istoric separat de cod), sub calea dată.
# Folosire: publish-date.sh <director-sursă> <cale-pe-ramură> <mesaj>
set -euo pipefail
src="$1"; dest="$2"; msg="$3"
work="$(mktemp -d)"
git config --global user.name "udbn-bot"
git config --global user.email "udbn-bot@users.noreply.github.com"
remote="https://x-access-token:${GITHUB_TOKEN:?GITHUB_TOKEN lipsește}@github.com/${GITHUB_REPOSITORY}.git"
if git ls-remote --exit-code --heads "$remote" date >/dev/null 2>&1; then
  git clone --depth 1 --branch date "$remote" "$work"
else
  git init -q -b date "$work"
  git -C "$work" remote add origin "$remote"
  echo "Ramura de date: rezultate ETL și sonde. Nu conține cod." > "$work/README.md"
fi
rm -rf "${work:?}/$dest"
mkdir -p "$work/$dest"
cp -R "$src"/. "$work/$dest/"
git -C "$work" add -A
if git -C "$work" diff --cached --quiet; then
  echo "Nicio schimbare."
  exit 0
fi
git -C "$work" commit -q -m "$msg"
git -C "$work" push origin date
