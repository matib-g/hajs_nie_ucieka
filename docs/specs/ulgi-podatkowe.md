# Specyfikacja: ulgi w podatku

**Status:** 24 grudnia 2026 Mati zgodził się na ulgi w podatku razem z resztą listy kolejnych prac (cytat w `docs/zalozenia.md`). Na liście było „ulgi w podatku, np. na dzieci”. Wybór ulg i zasady poniżej zaproponował Claude. Wszystkie kwoty są zmyślone.

## Cel

Rodzina dodaje dzieci i ulgi, które jej przysługują, a aplikacja mówi, ile dzięki nim zostanie w danym roku.

## Które ulgi

Wybrane są te, które dotyczą zwykłej rodziny i zmieniają podatek o wyraźną kwotę.

| Ulga | Co wpisuje użytkownik | Skala | Podatek liniowy | Ryczałt z działalności |
| --- | --- | --- | --- | --- |
| Na dzieci | Imię, data urodzenia, rodzice, koniec nauki, orzeczenie | Tak | Nie | Nie |
| Zerowy PIT dla młodych | Data urodzenia | Tylko umowa o pracę | Nie | Nie |
| Zerowy PIT dla rodzin 4+ | Nic, wynika z dzieci | Tak | Tak | Tak |
| Zerowy PIT na powrót | Pierwszy rok | Tak | Tak | Tak |
| Zerowy PIT dla pracujących seniorów | Od kiedy | Tak | Tak | Tak |
| Termomodernizacja | Rok i kwota | Tak | Tak | Tak |
| Darowizny i krew | Rok i kwota | Tak | Nie | Tak |
| Cele rehabilitacyjne | Rok i kwota | Tak | Nie | Tak |
| Internet | Rok i kwota | Tak | Nie | Tak |

IKZE działa jak dotąd, a wpłaty wpisuje się przy kontach podatkowych.

## Jak liczymy

Stawki, limity i źródła są w `docs/zasady-podatkowe.md`.

### Ulga na dzieci

- Miesięcznie 92,67 zł na pierwsze i drugie dziecko, 166,67 zł na trzecie i 225 zł na każde następne.
- Dziecko liczy się od miesiąca urodzenia do miesiąca 18. urodzin, a gdy się uczy, najdłużej do miesiąca 25. urodzin. Orzeczenie o niepełnosprawności znosi limit wieku.
- Przy jednym dziecku rodzice mogą mieć razem do 112 000 zł dochodu. Limit nie obowiązuje, gdy choć w jednym miesiącu roku dzieci jest dwoje, ani przy orzeczeniu. Do limitu liczymy dochód ze skali i podatku liniowego po składkach społecznych. Ryczałtu i przychodu z zerowym PIT-em nie liczymy.
- Ulga obniża podatek według skali obojga rodziców łącznie, bo mogą ją podzielić dowolnie.
- Gdy podatek jest niższy niż ulga, resztę wypłaca urząd, ale nie więcej niż składki społeczne i zdrowotne rodziców od pensji i działalności na skali. Składki od przychodu z zerowym PIT-em też się liczą.

### Zerowy PIT

- Obejmuje do 85 528 zł przychodu osoby w roku. To jeden limit dla wszystkich powodów.
- Składki są takie same jak bez ulgi.
- **Pensja:** zwolnienie obejmuje pierwsze miesiące, aż wyczerpie limit. Składek społecznych od zwolnionej części nie odliczamy. Roczne koszty uzyskania zostają w całości, ale nie są wyższe niż opodatkowana część pensji.
- **Działalność:** koszty i składki odliczamy w całości, zgodnie z wyjaśnieniami MF i interpretacją KIS dla rodzin 4+.
- Gdy ktoś ma kilka rodzajów przychodu, zwolnienie trafia tam, gdzie daje największą oszczędność.
- Pensję przypisujemy do ostatniego dnia miesiąca. Miesiąc 26. urodzin jest więc zwolniony tylko wtedy, gdy przypadają one ostatniego dnia.
- Rodzina 4+ ma zwolnienie za cały rok, także gdy czwarte dziecko urodziło się w grudniu. Ulga na powrót trwa cztery lata.

### Odliczenia od dochodu

- Termomodernizacja: do 53 000 zł na osobę. To limit łączny ze wszystkich lat, a aplikacja pilnuje go tylko w obrębie roku.
- Darowizny: do 6% dochodu na skali przed składkami i przychodu na ryczałcie.
- Internet: do 760 zł, w dwóch kolejnych latach. Za 2027 rok odliczy go tylko ten, kto zaczął w 2026.
- Odliczamy najpierw tam, gdzie oszczędność jest większa. Od ryczałtu z najmu prywatnego nie odliczamy.

### Prognoza miesiąca i symulacja

- Zerowy PIT podnosi miesięczną kwotę na rękę. Ulgę na dzieci i odliczenia pomijamy, bo wracają dopiero po zeznaniu rocznym.
- Symulacja uwzględnia ulgi, gdy liczy zwrot za wpłatę na IKZE.

## Co widać

- W „Dochodach i podatku” jest karta „Ulgi” z listą i przyciskiem „Dodaj ulgę”.
- Pod listą aplikacja pisze, ile zostaje dzięki ulgom, a gdy ulga nie działa, wyjaśnia dlaczego.
- Tabela „Skąd ta kwota” ma dodatkowe wiersze tylko wtedy, gdy jest co w nich pokazać.
- Formularz pokazuje pola wybranej ulgi i jej limit.

## Przykłady liczbowe

Kwoty dla 2026 roku policzył osobny skrypt na liczbach dziesiętnych. Każdy przykład jest testem.

### Ulga na dzieci

Małżeństwo z pensjami 8 200 zł i 14 000 zł brutto, wspólne rozliczenie, podatek bez ulg 19 665 zł.

| Dzieci | Ulga | Podatek |
| --- | --- | --- |
| Jedno | 0 zł, bo dochód to 223 876,56 zł | 19 665 zł |
| Jedno z orzeczeniem | 1 112,04 zł | 18 553 zł |
| Dwoje | 2 224,08 zł | 17 441 zł |
| Troje | 4 224,12 zł | 15 441 zł |

**Zwrot:** samotny rodzic trojga dzieci z pensją 4 806 zł ma podatek 2 012 zł i ulgę 4 224,12 zł. Podatek spada do zera, a urząd wypłaca 2 212,12 zł. Na rękę zostaje 47 498,32 zł.

### Zerowy PIT

- **Młody, 10 000 zł brutto przez cały rok:** zwolnione 85 528 zł, podstawa 26 746 zł, podatek 0 zł, na rękę 94 228,68 zł. Bez ulgi podatek wynosi 8 466 zł.
- **To samo, ale 26. urodziny 20 lipca:** zwolnione 60 000 zł, podstawa 48 774 zł, podatek 2 253 zł.
- **Pensja 14 000 zł i podatek liniowy**, 20 000 zł przychodu i 4 000 zł kosztów, tylko składka zdrowotna: zwolnienie działalności daje 36 271 zł podatku, a zwolnienie pensji 39 272 zł, więc aplikacja wybiera działalność.

Działalność z 20 000 zł przychodu i 4 000 zł kosztów miesięcznie, pełne składki z chorobową:

| Forma | Podstawa | Podatek | Na rękę w roku |
| --- | --- | --- | --- |
| Skala | 83 351 zł | 6 402 zł | 147 277,78 zł |
| Liniowy | 75 076 zł | 14 264 zł | 146 339,81 zł |
| Ryczałt 12% | 128 029 zł | 15 363 zł | 143 548,92 zł |

### Odliczenia

- **Pensja 8 200 zł**, 10 000 zł darowizn, 900 zł za internet i 20 000 zł na termomodernizację: odliczenie 5 724 + 760 + 20 000 = 26 484 zł, podstawa 55 425 zł, podatek 3 051 zł zamiast 6 229 zł.
- **Podatek liniowy jak wyżej**, 60 000 zł na termomodernizację i inne ulgi: odliczenie 53 000 zł, podstawa 107 604 zł, podatek 20 445 zł.
- **Ryczałt 12% jak wyżej**, 60 000 zł na termomodernizację, 20 000 zł darowizn i 760 zł za internet: odliczenie 53 000 + 14 400 + 760 = 68 160 zł, podstawa 145 397 zł, podatek 17 448 zł.

## Zapis danych

Dochodzą trzy rodzaje wpisów: `child`, `zeroTax` i `deduction`. Stare dane otwierają się bez zmian. Komputer ze starszą wersją aplikacji pokaże, że nie może odczytać części plików, a po aktualizacji wczyta je w całości.

## Czego nie robimy

- Rodziców bez ślubu (limit 56 000 zł na osobę) ani dzieci z różnych związków. Dwoje rodziców to małżeństwo przez cały rok, a jeden to samotny rodzic.
- Wspólnego rozliczenia samotnego rodzica z dzieckiem.
- Limitu dochodu uczącego się dziecka, 23 741,88 zł za 2026 rok. Aplikacja nie zna jego dochodów.
- Zysków kapitałowych w limicie 112 000 zł.
- Zerowego PIT-u dla umowy zlecenia. „Inny dochód” jest zawsze opodatkowany.
- Niższej składki zdrowotnej młodych przy bardzo niskiej pensji.
- Przenoszenia niewykorzystanej termomodernizacji na kolejne lata, podziału celów rehabilitacyjnych na limitowane i nielimitowane, składek związkowych, ulg dla firm i ulgi na zabytki.

Aplikacja nie sprawdza wszystkich warunków ulgi, tylko liczy jej skutek.
