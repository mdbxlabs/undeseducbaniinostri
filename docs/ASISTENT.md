# Ban, asistentul datelor

Ban apare ca panou lateral pe orice pagină (butonul „Întreabă-l pe Ban”, vizibil doar când asistentul e activ) și ca pagină întreagă la `/asistent`. Panoul trimite și pagina pe care te afli, ca „aici” să aibă sens. Este o conversație cu un model de limbaj care răspunde **doar** cu
cifrele pe care le primește de la unelte de citire ale site-ului. Nu are acces la internet
și nu poate scrie nimic.

## Cum e construit

- **Mastra** (`@mastra/core`, Apache-2.0): agentul, uneltele și fluxul de evenimente
  (`apps/web/src/lib/assistant/`).
- **Unelte (doar citire):** `cauta_localitate`, `fisa_localitate`, `cauta_institutie`,
  `datorie_publica`, `buget_pe_functii`. Folosesc aceleași încărcătoare ca paginile; sumele
  rămân text zecimal exact, `null` înseamnă lipsă. Sursele neverificate de un om nu sunt
  servite în producție (la fel ca în serverul MCP, `MCP_PREVIEW=1` le arată marcate).
- **Interfață generativă:** rezultatul unei unelte e redat cu componentele site-ului
  (listă de localități, fișă, treemap al cheltuielilor), nu ca text liber
  (`components/assistant-results.tsx`).
- **Limite pe răspuns** (`RUN_OPTIONS` în `agent.ts`): cel mult 5 pași (apeluri de model),
  900 de tokeni de ieșire, temperatură 0,2, 60 de secunde în total și 20 de secunde până la
  primul fragment. Agentul e `durable: false`: când omul închide pagina, rularea se oprește.
- **Curățarea textului:** `UnicodeNormalizer` scoate caracterele de control și spațiile
  înșelătoare din întrebare înainte să ajungă la model.
- **Contextul paginii** se trimite prin opțiunea `context` a Mastra (nu ca mesaj de sistem),
  doar pentru răspunsul curent.
- **Erori:** în jurnalul serverului apare doar tipul și mesajul erorii, niciodată întrebarea.
- **Public și consimțământ:** Ban este destinat persoanelor de peste 18 ani; înainte de primul mesaj
  se cere un consimțământ explicit, care include confirmarea vârstei și avertizarea să nu se scrie
  date personale, informații confidențiale sau date despre alte persoane.
- **CopilotKit:** nu este folosit deocamdată. Runtime-ul lui cere o grămadă de dependențe
  (express, langchain etc.) pentru ce acoperă deja uneltele Mastra și componentele noastre.
  Se poate adăuga mai târziu peste același agent (`@ag-ui/mastra`) dacă vrem funcții în plus.

## Pornire

Asistentul este **oprit** până când setezi cheia, ca site-ul să nu coste nimic fără voia ta.

| Variabilă               | Rol                                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`     | Cheia de la Anthropic Console. Fără ea, pagina spune că asistentul nu e activ și API-ul răspunde 503. |
| `ASSISTANT_MODEL`       | Modelul, implicit `anthropic/claude-haiku-5-5` (cel mai ieftin).                                      |
| `ASSISTANT_PER_IP_HOUR` | Întrebări pe oră pentru o rețea (implicit 20).                                                        |
| `ASSISTANT_PER_IP_DAY`  | Întrebări pe zi pentru o rețea (implicit 60).                                                         |
| `ASSISTANT_PER_DAY`     | Plafon zilnic global (implicit 300), resetat la miezul nopții, ora României.                          |
| `ASSISTANT_QUOTA_FILE`  | Fișierul în care se salvează contoarele zilei, pe un volum: `/data/asistent-cota.json`.               |
| `ASSISTANT_IP_HEADER`   | Doar în spatele Cloudflare cu proxy activ: `cf-connecting-ip`. Altfel nu se setează.                  |

Cheia se pune **doar** în variabilele de mediu ale serverului, niciodată în cod sau într-un
fișier din repository. Repository-ul e public: în cod apare doar numele variabilei. Pentru Ban
folosește o cheie separată, numită de exemplu `udbn-site`, ca să o poți revoca fără să atingi
altceva. Variabila nu are prefixul `VITE_`, deci nu ajunge niciodată în JavaScript-ul trimis
browserului.

O „rețea” e o adresă IPv4 sau un bloc IPv6 /64 (un abonat primește de obicei un /64 întreg).
Adresa se ia din ultimul element din `X-Forwarded-For`, cel pus de Traefik; primul îl poate
scrie oricine.

## Cost

Plătești la token, nu pe lună. O întrebare înseamnă, de regulă, câteva mii de tokeni de
intrare (instrucțiunile, uneltele și rezultatele lor) și câteva sute de ieșire; uneori două
sau trei apeluri către model, fiindcă modelul cere întâi unelte. Prețurile exacte pe milion de
tokeni sunt pe pagina de prețuri Anthropic și se schimbă, deci nu le scriem aici.

Protecții, în ordinea în care contează:

1. **Plafon de cheltuială în Anthropic Console** (setează-l tu, de pildă 5 € pe lună): e limita
   reală, dincolo de orice cod.
2. Plafoanele din cod (variabilele de mai sus). Contoarele zilei se păstrează după un deploy
   dacă `ASSISTANT_QUOTA_FILE` e pe un volum; fereastra pe oră e doar în memorie. Sunt o plasă,
   nu o garanție.
3. Modelul mic implicit și limita de 5 pași pe întrebare.

## Ce nu face

Nu are memorie între vizite, nu caută pe internet și nu răspunde despre date pe care site-ul
nu le are. Cifrele importante trebuie verificate în paginile la care trimite.
