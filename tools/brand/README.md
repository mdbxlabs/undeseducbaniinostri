# Identitatea vizuală

- `logo.svg` / `logo.png`: semnul și numele, pe hârtie deschisă.
- `logo-intunecat.svg` / `.png`: aceeași variantă pe fond închis.
- `semn.svg` / `.png`: doar ștampila (avatar pe rețele, imprimate).
- `coperta.svg` / `.png`: coperta profilurilor de pe rețele (1500×500).
- `favicon.svg`: inelul cu „lei”, lizibil la 16–32 px.
- `og.svg` / `og.png`: imaginea pentru distribuirea pe rețele (1200×630).
- `icon-app.svg` / `.png`: pictograma aplicației (telefon, 512×512).

Culori: hârtie `#f2f4f1`, cerneală `#18202c`; tricolorul (albastru `#002b7f`, galben
`#fcd116`, roșu `#ce1126`) doar în marcă: inelul ștampilei și banda de sus. Hărțile și
graficele folosesc o singură nuanță neutră (violet `#5b3e9e`), ca nicio culoare de partid
să nu se citească în date. Litera: Bricolage Grotesque (SIL Open Font License), 800, lățime 78.
Textul din logo e vectorizat, deci nu depinde de fonturile instalate.

Regenerare: `python3 tools/brand/make_brand.py` (după `pnpm install`; cere `fonttools`
și `brotli`), apoi exportul PNG cu `cairosvg`.
