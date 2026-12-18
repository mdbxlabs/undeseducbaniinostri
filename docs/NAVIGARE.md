# Structura site-ului și navigarea

Sursa unică: `apps/web/src/lib/site-navigation.ts`. Din ea ies meniul de sus, bara
secțiunii (paginile surori, cu pagina curentă marcată), meniul de pe telefon, paginile de
prezentare ale secțiunilor și `/harta`.

Secțiuni: Bani publici, Societate și economie, Legi și politică, Achiziții și instituții,
Ban (asistentul) și Surse. Pagina de pornire nu e într-o secțiune.

Reguli (le verifică `site-navigation.test.ts`):

- orice pagină statică din `sitemap.xml` apare în meniu, și invers;
- o pagină aparține unei singure secțiuni;
- fișele de detaliu (`/localitati/$id`, `/institutii/$cui`, `/firme/$cui`) aparțin secțiunii
  părinte, prin `also`.

Când adaugi o pagină: o pui într-o secțiune, îi dai o frază în `navn_*` (în `ro.json`) și o treci în `sitemap.xml` și în lista din `e2e/pagini.spec.ts`.
