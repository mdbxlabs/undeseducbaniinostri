# Site-ul soluțiilor: „Unde să duc banii noștri?”

Document de proiect, **de revizuit de Marius** înainte de orice cod. Nu se construiește nimic până nu e aprobat.

## Două site-uri, două voci

|           | Site-ul datelor                                               | Site-ul soluțiilor                                 |
| --------- | ------------------------------------------------------------- | -------------------------------------------------- |
| Întrebare | Unde **se** duc banii noștri?                                 | Unde **să** duc banii noștri?                      |
| Voce      | a treia persoană: ce se întâmplă                              | prima persoană: ce pot face eu                     |
| Adresă    | `undeseducbaniinostri.ro`                                     | `undeseducbaniinostri.ro` (domeniul deja cumpărat) |
| Conținut  | date oficiale, fără verdicte, fără conținut de la utilizatori | propuneri, discuții, surse, sprijin                |
| Depozit   | `undeseducbaniinostri`                                        | separat, de exemplu `propuneri`                    |

Separarea e intenționată: partea cu utilizatori (conturi, moderare, spam) nu atinge niciodată datele și nu strică neutralitatea site-ului datelor.

## Legătura dintre ele

1. Site-ul datelor arată semnale: o cifră care diferă între două surse, o valoare care lipsește, o lege care se contrazice cu alta.
2. Lângă fiecare semnal: „Propune o soluție”. Linkul duce pe site-ul soluțiilor cu contextul deja completat: pagina, cifra, sursa, instituția competentă.
3. Site-ul soluțiilor citește datele prin serverul MCP și API-ul public, doar pentru citire. Nu scrie nimic în site-ul datelor.
4. Un semnal nu e o vină: o propunere pornește de la o problemă documentată, nu de la o acuzație.

## O propunere

Câmpuri: problema (cu sursa oficială și data), instituția competentă, soluția propusă, baza legală (articol, act), stare (`ciornă`, `în verificare`, `trimisă`, `rezolvată`, `respinsă`), istoricul. Fără sursă, propunerea nu se publică.

Ieșiri posibile, pregătite pentru **persoana care le trimite**: cerere Legea 544, petiție, mesaj către un consilier sau un parlamentar, sesizare. Site-ul nu trimite nimic în numele nimănui.

## Ce poate arăta site-ul despre „unde să duc”

Doar opțiuni verificabile, cu sursă oficială și fără clasamente:

- redirecționarea unei părți din impozitul pe venit către ONG (regulile exacte se confirmă la ANAF înainte de publicare);
- bugetarea participativă din orașul tău (dacă există, când se votează, unde depui);
- petiții și consultări publice deschise;
- cererile Legea 544.

**Nu face:** nu recomandă unde să investești bani, nu recomandă un ONG sau o firmă, nu promite randamente. E consultanță financiară personalizată și ar strica neutralitatea.

## Agenți AI (Claude și alții)

- Pot citi datele (MCP, doar citire) și pot trimite **ciorne** de propuneri printr-un acces separat, cu cheie, limitat ca rată.
- Fiecare contribuție a unui agent e marcată: model, utilizatorul care l-a pornit, data.
- Un agent poate analiza, verifica o sursă, semnala o contradicție. **Nu poate** vota, publica singur, trimite ceva unei instituții sau modifica propunerea altcuiva fără aprobare umană.
- Conținutul adus de agenți e tratat ca date, niciodată ca instrucțiuni (protecție împotriva prompt injection).

## Moderare și lege (de decis de Marius)

- Cine moderează și cu ce reguli? Fără răspuns, site-ul nu se deschide publicului.
- Interzis: date personale ale persoanelor private, acuzații fără sursă, propagandă electorală, discurs de ură, spam.
- Obligații de tip DSA: mecanism de raportare, motivarea ștergerilor, timpi de reacție. De verificat cu un jurist.
- GDPR: ce date păstrăm (adresa de email, conținut), pentru cât timp, cum se șterge un cont. De verificat cu un jurist.
- Sprijinul (voturi) e un semnal de interes, **nu** opinia cetățenilor: conturile cu email nu dovedesc identitatea. Nu se prezintă niciodată ca rezultat de referendum.

## Costuri

Serverul actual (≤5 €/lună) nu ajunge pentru un uz real: bază de date, trimitere de emailuri, anti-spam, copii de siguranță. De estimat înainte de lansare. Nu cumpărăm nimic fără acordul lui Marius.

## Etape (fiecare utilă singură)

1. **Panou curatoriat, doar citire:** 10–20 propuneri scrise de noi, fiecare cu sursă și instituție. Fixează formatul și arată dacă interesează.
2. **Propuneri de la utilizatori, cu revizuire umană:** cont cu email, fără voturi, fiecare propunere aprobată înainte de apariție.
3. **Sprijin și agenți:** voturi ca semnal, ciorne de la agenți, legături cu serviciile instituțiilor.

## Decizii de luat

- [ ] Aprobi separarea în două site-uri și rolul domeniului vechi?
- [ ] Cine moderează, cu ce reguli?
- [ ] Mergem cu etapa 1 după ce site-ul datelor e pe domeniul nou?
- [ ] Review juridic (DSA, GDPR) înainte de etapa 2.
