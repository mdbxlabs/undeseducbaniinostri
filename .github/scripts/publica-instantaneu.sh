#!/usr/bin/env bash
# Publică un instantaneu de date după clasificarea riscului (decizia mentenantului, 12.12.2026).
# Folosire: publica-instantaneu.sh <fișier> <titlu>
#   verde  → toate porțile trec, nimic neobișnuit: se publică direct pe main;
#   risc   → PR cu dovezile; se publică doar după comentariul „/aproba” al unui mentenant;
#   blocat → nu se publică; se deschide (sau se completează) o problemă `date-automat`.
# Verificarea sursei (verifiedAt) rămâne umană și nu e atinsă aici.
set -euo pipefail
file="$1"; title="$2"
name=$(basename "$file" .json)
run_url="${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}"
log="$RUNNER_TEMP/publicare-$name.log"; : > "$log"

git config user.name "udbn-bot"
git config user.email "udbn-bot@users.noreply.github.com"

issue() {
  local reason="$1" body="$RUNNER_TEMP/issue-$name.md"
  { echo "Publicarea automată a fost oprită: **$reason**"; echo
    [ -f "$RUNNER_TEMP/clasificare-$name.json" ] && { echo '```json'; cat "$RUNNER_TEMP/clasificare-$name.json"; echo '```'; }
    echo; echo '<details><summary>Jurnal</summary>'; echo; echo '```'; tail -80 "$log"; echo '```'; echo '</details>'
    echo; echo "Rularea: $run_url"; } > "$body"
  local t="Date automate: $title nu a fost publicat"
  gh label create date-automat --color 5b3e9e --description "Publicare automată de date oprită" 2>/dev/null || true
  local n
  n=$(gh issue list --state open --label date-automat --search "in:title \"$t\"" --json number -q '.[0].number' || true)
  if [ -n "$n" ]; then gh issue comment "$n" --body-file "$body"; else gh issue create --title "$t" --label date-automat --body-file "$body"; fi
  echo "::error::$reason"; exit 1
}

if [ "${GITHUB_REF:-}" != "refs/heads/main" ]; then
  echo "Rulare pe ${GITHUB_REF:-?}: nu public (doar de pe main)."; exit 0
fi
[ "$(wc -c < "$file")" -ge 2000 ] || issue "instantaneul $file e gol sau aproape gol"
if git ls-files --error-unmatch "$file" >/dev/null 2>&1 && git diff --quiet -- "$file"; then
  echo "Instantaneul $file nu s-a schimbat."; exit 0
fi

git fetch -q origin main
pnpm install --frozen-lockfile >>"$log" 2>&1 || issue "instalarea dependențelor a eșuat"
pnpm --filter @udbn/web test >>"$log" 2>&1 || issue "contractul de date sau testele unitare au eșuat"

node tools/revizie/clasifica.mjs "$file" --base origin/main > "$RUNNER_TEMP/clasificare-$name.json" 2>>"$log" \
  || issue "clasificarea riscului nu a rulat"
level=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).nivel)" "$RUNNER_TEMP/clasificare-$name.json")
{ echo "### Clasificare: $level"; echo '```json'; cat "$RUNNER_TEMP/clasificare-$name.json"; echo '```'; } >> "$GITHUB_STEP_SUMMARY"

case "$level" in
  blocat) issue "porțile automate au blocat instantaneul" ;;
  verde)
    git add "$file"
    git commit -q -m "Date: $title (publicare automată, rularea ${GITHUB_RUN_ID})"
    for i in 1 2 3; do
      if git pull -q --rebase origin main && git push -q origin HEAD:main; then
        echo "Publicat automat pe main." >> "$GITHUB_STEP_SUMMARY"; exit 0
      fi
      sleep $((i * 10))
    done
    issue "nu am putut publica pe main după 3 încercări" ;;
  risc)
    branch="date-site/$name-${GITHUB_RUN_ID}"
    # Ramura pornește de la main-ul de acum, cu un singur fișier schimbat. Pornită de la checkout-ul
    # de la începutul rulării, ar putea conține versiuni vechi ale workflow-urilor, pe care
    # GITHUB_TOKEN nu are voie să le scrie (rularea 50259049713).
    cp "$file" "$RUNNER_TEMP/instantaneu-$name.json"
    git checkout -q -- "$file"
    git fetch -q origin main
    git checkout -q -B "$branch" origin/main
    cp "$RUNNER_TEMP/instantaneu-$name.json" "$file"
    git add "$file"
    git commit -q -m "Date: $title (de aprobat, rularea ${GITHUB_RUN_ID})"
    git push -q origin "$branch"
    body="$RUNNER_TEMP/pr-$name.md"
    node tools/revizie/corp-pr.mjs "$RUNNER_TEMP/clasificare-$name.json" "$file" "$run_url" > "$body"
    gh label create date-de-verificat --color 9a6700 --description "Date cu risc: așteaptă /aproba" 2>/dev/null || true
    # Un instantaneu mai nou al aceluiași fișier îl înlocuiește pe cel vechi, încă neaprobat.
    for old in $(gh pr list --state open --label date-de-verificat --json number,headRefName \
        -q ".[] | select(.headRefName | startswith(\"date-site/$name-\")) | .number"); do
      gh pr close "$old" --delete-branch --comment "Înlocuit de un instantaneu mai nou." || true
    done
    gh pr create --base main --head "$branch" --label date-de-verificat \
      --title "Date de aprobat: $title" --body-file "$body" \
      || issue "instantaneul are risc și cere aprobare, dar Actions nu poate deschide PR-ul; ramura $branch e publicată (se activează Allow GitHub Actions to create and approve pull requests)"
    echo "Risc: PR deschis, așteaptă /aproba." >> "$GITHUB_STEP_SUMMARY" ;;
  *) issue "nivel de risc necunoscut: $level" ;;
esac
