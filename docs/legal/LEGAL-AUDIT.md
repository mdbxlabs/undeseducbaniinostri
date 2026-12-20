# Audit de conformitate al surselor

Stare: **proiect de lucru, nerevizuit de un jurist**. Nu constituie aviz juridic.

## Cum se citește

Fiecare sursă are o politică în `packages/registry/politici.json`, citită de ETL (`etl/src/udbn_etl/politici.py`) și de site (`packages/registry/src/politici.ts`). Regulile de decizie sunt aceleași în ambele limbaje și se verifică pe cazuri comune (`politici.cazuri.json`).

- **Stare**: `allowed`, `conditional`, `link_only`, `quarantined`, `blocked`.
- **Certitudine**: A = lege sau pagină oficială; B = jurisprudență sau practică; C = interpretare sau decizie de proiect; D = negăsit.
- **Permisiune pe acțiune** (`acquire`, `automatedAccess`, `classify`, `display`, `redistribute`, `commercialUse`, `archive`): `allowed`, `conditional`, `denied`, `unknown`. `unknown` se tratează ca interzis.
- O sursă fără politică este refuzată. Decizia unei surse este cea mai permisivă dintre resursele ei.

## Cerințe verificate și decizii prudențiale

Cerințele verificate au dovadă citată în câmpul `evidence` al politicii (adresă, citat, dată). Tot restul este decizie prudențială a proiectului, marcată cu certitudine C sau D.

| Verificat la 2026-12-20 prin cereri GET din fluxul `probe-ro` | Rezultat                                |
| ------------------------------------------------------------- | --------------------------------------- |
| `data.gov.ro/robots.txt`                                      | `Disallow: /api/`, `Crawl-Delay: 10`    |
| `cdep.ro/robots.txt`                                          | `Disallow: /declaratii/`                |
| e-licitatie.ro                                                | interzis accesul prin mijloace automate |

## Stări la lansare

- **Permise**: Eurostat (patru seturi), TED.
- **Condiționate**: date MF și MDLPA (Legea 179/2022, art. 3), ANAP prin data.gov.ro (interval de 10 s), UE coeziune, OSM (ODbL), GISCO, Senat, Camera, rezultatevot, buletin petrolier UE, CNIR.
- **Blocate**: portalul SICAP, declarațiile ANI.
- **Carantină**: surse planificate fără verificare (MF transparență bugetară, ONRC, ANAF, INSSE Tempo, portalul legislativ, CCR, Kohesio), Factual și LegiNoi.

## Surse care se contrazic

Unde dosarul de cercetare și raportul secundar diferă, s-a aplicat lectura restrictivă.

| Subiect | Dosar                                                 | Raport secundar        | Aplicat   |
| ------- | ----------------------------------------------------- | ---------------------- | --------- |
| LegiNoi | verificarea lanțului de drepturi înainte de utilizare | integrare cu atribuire | carantină |

Afirmații din raportul secundar **neverificate** de proiect: hotărâri CJUE invocate, ghiduri ale Comisiei privind Regulamentul IA, acord de prelucrare cu furnizorul modelului, structura alineatelor art. 94¹. Nu fundamentează nicio decizie.

## De verificat (negăsit)

Lanțul de drepturi al LegiNoi; răspunsul la cererea de reutilizare Legea 179/2022; regimul datelor personale din voturi și rezultate; durata de păstrare a jurnalelor de la găzduire.

## Riscuri rămase

- `data.gov.ro` interzice `/api/` în robots.txt; adaptorul SICAP folosește API-ul CKAN, cu interval de 10 s.
- Instantaneele deja publicate în depozit (MF, MDLPA, Senat) rămân redistribuite, deși pentru unele permisiunea `redistribute` este `unknown`.
- Titularul, contactul și păstrarea jurnalelor nu sunt definite.
