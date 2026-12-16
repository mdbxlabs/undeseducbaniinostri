#!/usr/bin/env bash
# Verifică, de pe un server oarecare, dacă sursele blocate din GitHub Actions răspund.
# Nu ocolește nimic: o singură cerere GET, cu agentul de utilizator al proiectului.
# Rulare: bash prova-acces.sh   (nu cere root, nu instalează nimic)
set -u
UA="undeseducbaniinostri-probe/0.1 (+https://github.com/mariusdanielbuzatu/undeseducbaniinostri)"
echo "IP public: $(curl -s -4 --max-time 10 https://api.ipify.org || echo necunoscut)"
for url in \
  https://legislatie.just.ro/ \
  https://www.cdep.ro/ \
  https://data.gov.ro/ \
  https://www.ccr.ro/ \
  https://e-licitatie.ro/ \
  https://www.senat.ro/ \
  https://statistici.insse.ro:8077/tempo-online/; do
  for ipv in 4 6; do
    out=$(curl -s -"$ipv" -o /dev/null -A "$UA" --max-time 25 -w "%{http_code} %{time_total}s" "$url" 2>&1)
    code=$?
    if [ "$code" -eq 0 ]; then echo "IPv$ipv  $out  $url"; else echo "IPv$ipv  eroare curl $code  $url"; fi
  done
done
