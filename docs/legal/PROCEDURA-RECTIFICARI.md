# Procedura de rectificări și semnalări

Canale: formularul public „Eroare de date" din depozit (`.github/ISSUE_TEMPLATE/eroare-date.yml`), pentru erori fără date personale, și adresa de contact din `VITE_CONTACT_EMAIL`, pentru cereri privind date personale și drepturi de proprietate intelectuală.

Registrul public: `apps/web/src/data/rectificari.json`, afișat la `/suport`. Pornește gol.

| Câmp            | Descriere                                                    |
| --------------- | ------------------------------------------------------------ |
| `receivedAt`    | data primirii                                                |
| sursă și adresă | înregistrarea semnalată                                      |
| categorie       | eroare de date, drept la ștergere, drepturi de autor, altele |
| stare           | primită, în analiză, corectată, respinsă                     |
| responsabil     | persoana care analizează                                     |
| decizie și date | motivarea și momentele deciziei                              |

Termene:

| Situație                                         | Termen                                                        |
| ------------------------------------------------ | ------------------------------------------------------------- |
| Confirmarea primirii                             | 2 zile lucrătoare                                             |
| Risc semnificativ pentru reputația unei persoane | Element suspendat cât timp se verifică, în cel mult 24 de ore |
| Eroare obișnuită                                 | Verificare și decizie în 7 zile                               |
| Cerere privind date personale (GDPR)             | Cel mult o lună, art. 12 alin. (3) din GDPR                   |

Doar termenul GDPR provine din lege; celelalte sunt angajamente interne. Corecția se face la sursă
(instantaneu, pagină, API, memorie cache, MCP) și se înregistrează în registrul public, fără date
personale inutile.
