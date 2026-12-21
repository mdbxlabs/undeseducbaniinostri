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
# GitHub refuză fișierele peste 100 MB. Fișierele brute mari rămân identificate prin SHA-256 în
# chitanța lor și se pot descărca din nou de la sursa oficială; aici se notează doar lista lor.
mari="$(find "$work/$dest" -type f -size +50M)"
if [ -n "$mari" ]; then
  while IFS= read -r f; do
    echo "${f#"$work/$dest/"}	$(stat -c %s "$f")	$(sha256sum "$f" | cut -d' ' -f1)"
    rm -f "$f"
  done <<<"$mari" > "$work/$dest/FISIERE-MARI-NEPUBLICATE.tsv"
fi
git -C "$work" add -A
if git -C "$work" diff --cached --quiet; then
  echo "Nicio schimbare."
  exit 0
fi
git -C "$work" commit -q -m "$msg"
# Mai multe ETL-uri pot publica în același timp; fiecare scrie doar sub calea lui, deci
# rebase-ul nu are conflicte. Se reîncearcă de câteva ori, cu pauză crescătoare.
for i in 1 2 3 4 5; do
  if git -C "$work" push -q origin date; then exit 0; fi
  sleep $((i * 5))
  git -C "$work" pull -q --rebase origin date
done
echo "::error::Nu am putut publica pe ramura date după 5 încercări." >&2
exit 1
