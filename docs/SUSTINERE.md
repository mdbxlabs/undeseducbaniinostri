# Newsletter și donații: ce trebuie configurat

Paginile există (`/sustine`, `/credite`); butoanele apar doar după ce sunt create
conturile și setate două variabile la build (în Dokploy sau în `.env` pe server):

| Variabilă                | Ce pui                                     | Exemplu                                                              |
| ------------------------ | ------------------------------------------ | -------------------------------------------------------------------- |
| `VITE_NEWSLETTER_ACTION` | adresa la care formularul trimite e-mailul | Buttondown: `https://buttondown.com/api/emails/embed-subscribe/NUME` |
| `VITE_DONATE_URL`        | pagina de donații                          | `https://buymeacoffee.com/NUME` sau un link Revolut / Stripe         |

Recomandare: **Buttondown** pentru newsletter (gratuit până la 100 de abonați, fără
reclame, export oricând) și **Buy Me a Coffee** sau **Revolut** pentru donații.
Alternativă fără terți: listmonk pe serverul din România (îl putem instala noi).

Regula de independență (scrisă și pe pagină): nu acceptăm bani de la partide, de la
instituțiile analizate sau de la firmele din contractele afișate.
