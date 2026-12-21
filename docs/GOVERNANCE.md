# Cum se conduce proiectul

Cine răspunde de „Unde se duc banii noștri?” și cum se iau deciziile. Scopul e corectitudinea
datelor și continuitatea, fără birocrație inutilă.

## Mentenant

- Marius Daniel Buzatu ([@mdbxlabs](https://github.com/mdbxlabs)): decide perimetrul produsului,
  verifică și integrează contribuțiile, ține registrul surselor și răspunde de lansări și de
  incidente.

Când apar alți mentenanți, se adaugă aici și în `.github/CODEOWNERS`.

## Reguli care nu se negociază

Sunt în [docs/PRINCIPII.md](PRINCIPII.md) și în [AGENTS.md](../AGENTS.md): nicio cifră fără sursă
și dată; nu inventăm date; `NULL` nu e `0`; măsuri diferite nu se adună; un semnal nu e o vină.

## Cine poate declara o sursă „activă”

O sursă trece în `activ` doar cu `verifiedAt`, scris în două feluri (decizia 1,
[docs/VERIFICARE.md](VERIFICARE.md)): de workflow-ul „Verificarea surselor”, când cifrele
reproduse din fișierul oficial sunt identice (nivelul verde), sau de mentenant, după o comparație
făcută de mână. Niciun agent și niciun contributor nu setează `verifiedAt` și nu scrie `/aproba`.
Până la verificare, cifrele apar doar în versiunea de previzualizare.

## Cum se iau deciziile

Pentru schimbări mici și reversibile ajunge o cerere de modificare, concentrată pe o singură
problemă. Pentru surse noi, pagini noi sau schimbări mari se pornește de la o problemă sau de la o
cerere în lucru care descrie nevoia, perimetrul și riscurile. Deciziile luate sunt în
[docs/DECIZII.md](DECIZII.md). Nu votăm și nu avem comitete: se bazează pe surse, teste și
comportament observabil. La dezacord se alege varianta cea mai mică și mai ușor de anulat; fără
dovezi, rămâne ce există.

## Cereri de modificare

Fiecare cerere pleacă de la `main` actual, are un singur scop, explică ce nu a fost verificat și
trece verificările din [CONTRIBUTING.md](../.github/CONTRIBUTING.md). Integrarea se face cu „squash”, doar cu
verificările automate verzi. Verificările verzi sunt necesare, dar nu dovedesc că datele sau
interfața sunt corecte: se verifică și ce se vede pe site.

## Incidente

Un incident de securitate sau de disponibilitate permite mentenantului un revert sau o corecție
limitată, fără așteptarea verificărilor obișnuite. Se păstrează dovezile și, cât mai curând, o
cerere de modificare sau o notă explică cauza, schimbarea și verificarea. Rollbackul obișnuit este
revertul unei singure cereri; istoricul lui `main` nu se rescrie.

Când un incident poate afecta datele personale ale unor persoane, ANSPDCP se notifică în cel mult 72
de ore de la luarea la cunoștință (art. 33 din GDPR), dacă riscul nu este improbabil. Secretele,
credențialele și detaliile exploatabile nu se scriu în probleme sau jurnale publice.

## Contribuții cu ajutor AI

Sunt binevenite, cu aceleași reguli ca orice contribuție. Cine trimite codul răspunde de el,
inclusiv de cifre și de surse. Ce a scris un asistent nu se publică fără să fi fost citit și verificat de un om.
