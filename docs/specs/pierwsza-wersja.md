# Specyfikacja pierwszej wersji: majątek i zobowiązania

**Status:** propozycja Claude z 23 grudnia 2026, czeka na akceptację Matiego. Wszystkie kwoty są zmyślone.

## Cel

Rodzina otwiera program i w kilka sekund wie, ile ma, ile jest winna i czy majątek netto rośnie. Przy każdym kredycie może sprawdzić, co da nadpłata.

## Ekrany

1. **Majątek:** wartość netto, zmiana w wybranym okresie, wykres w czasie oraz lista aktywów i zobowiązań.
2. **Aktywo:** historia wartości, dane zależne od typu, właściciel, konto (zwykłe, IKE, IKZE lub OKI).
3. **Zobowiązanie:** saldo, rata, data spłaty, harmonogram i kalkulator nadpłaty.
4. **Konta podatkowe:** wpłaty i pozostały limit IKE i IKZE dla każdej osoby, szacowany podatek od OKI.
5. **Ustawienia:** folder danych, hasło, osoby, źródła notowań.

Na dole każdego ekranu jest tekst „Stworzył Mateusz Nowicki-Gorol”.

## Zasady działania

### Majątek

- Wartość netto to suma aktywów minus suma zobowiązań. Wszystko pokazujemy w PLN.
- Każda wartość ma datę i źródło: notowanie, wpis ręczny albo obliczenie.
- Między dwiema datami obowiązuje ostatnia znana wartość. Dane z przyszłości nie wpływają na przeszłość.
- Gdy pobieranie notowań zawiedzie, zostaje ostatnia cena z widoczną datą.
- Wpis ręczny ma pierwszeństwo przed notowaniem z tego samego dnia.

| Typ aktywa | Skąd wartość |
| --- | --- |
| Konto, lokata | Saldo wpisane ręcznie, odsetki lokaty według oprocentowania |
| ETF, akcje | Liczba jednostek × cena × kurs NBP |
| Obligacje skarbowe | Wartość nominalna i odsetki narosłe do dziś |
| Złoto | Gramy czystego złota × cena NBP. Cena w skupie może być inna |
| Nieruchomość, samochód | Wycena wpisana ręcznie |

### Zobowiązania

- Oprocentowanie miesięczne to stopa roczna / 12. Bank może liczyć odsetki dziennie, więc wynik jest przybliżeniem i aplikacja to pisze.
- Kwoty zaokrąglamy do grosza w każdym miesiącu. Ostatnia rata wyrównuje różnicę.
- Raty mogą być równe albo malejące.
- Kredyt ze zmienną stopą ma listę stóp z datami. Po zmianie stopy ratę liczymy na nowo dla pozostałego okresu. To samo dotyczy końca okresu stałej stopy.
- Nadpłata może być jednorazowa albo comiesięczna. Użytkownik wybiera krótszy okres albo niższą ratę.
- Prowizję za nadpłatę wpisuje użytkownik. Domyślnie wynosi 0 zł i jest pokazana osobno od odsetek.
- Leasing ma opłatę wstępną, raty i wykup. W tej wersji nie ma nadpłaty leasingu, bo warunki zależą od umowy.

### Konta podatkowe

- Limity i stawki pochodzą z `docs/zasady-podatkowe.md` i mają rok obowiązywania.
- Limit IKE i IKZE liczymy osobno dla każdej osoby.
- Podatek od OKI jest szacunkiem na podstawie średniej wartości w roku.

### Dane

- Dane są zaszyfrowane wspólnym hasłem. Aplikacja działa bez internetu.
- Zmiany z dwóch komputerów łączą się bez utraty wpisów. Zmiana tej samej pozycji w dwóch miejscach wywołuje pytanie, którą wersję zachować.
- Brakujący lub uszkodzony plik nie kasuje pozostałych danych, a aplikacja wskazuje, którego pliku nie odczytała.

## Przykłady liczbowe

Każdy przykład stanie się testem. Kwoty policzono skryptem na liczbach dziesiętnych, z zaokrągleniem do grosza w każdym miesiącu.

### Kredyt: 400 000 zł, 300 miesięcy, 7% rocznie

Rata równa: 400 000 × (0,07 / 12) / (1 − (1 + 0,07 / 12)^−300) = **2 827,12 zł**.

| Wariant | Rata | Liczba rat | Suma odsetek | Oszczędność |
| --- | --- | --- | --- | --- |
| Bez nadpłaty | 2 827,12 zł | 300 | 448 133,37 zł | – |
| 500 zł co miesiąc, krótszy okres | 2 827,12 zł | 208 | 291 202,95 zł | 156 930,42 zł |
| 50 000 zł po 12. racie, krótszy okres | 2 827,12 zł | 225 | 284 849,39 zł | 163 283,98 zł |
| 50 000 zł po 12. racie, niższa rata | 2 468,24 zł od 13. raty | 300 | 394 776,10 zł | 53 357,27 zł |

- **Zmiana stopy** na 6% od 13. raty: nowa rata 2 583,77 zł, suma odsetek 378 051,90 zł.
- **Raty malejące** przy 7%: pierwsza rata 3 666,66 zł, suma odsetek 351 167,53 zł. Część kapitałowa to 1 333,33 zł, a ostatnia rata wyrównuje grosze.

### Leasing

Wartość 100 000 zł, opłata wstępna 20 000 zł, 35 rat po 2 800 zł, wykup 1 000 zł. Razem 20 000 + 98 000 + 1 000 = **119 000 zł**, czyli 19 000 zł ponad wartość.

### Obligacja z coroczną kapitalizacją

100 sztuk po 100 zł, 6% w pierwszym roku, 5% w drugim, wycena po 183 dniach drugiego roku: 10 000 × 1,06 × (1 + 0,05 × 183 / 365) = **10 865,73 zł**, przed podatkiem i opłatą za wcześniejszy wykup.

### Podatek od OKI w 2027 roku

| Średnia wartość inwestycji | Średnia wartość oszczędności | Podstawa | Podatek 0,85% |
| --- | --- | --- | --- |
| 150 000 zł | 0 zł | 50 000 zł | 425,00 zł |
| 20 000 zł | 40 000 zł | 15 000 zł, bo zwolnienie obejmuje 25 000 zł oszczędności | 127,50 zł |
| 80 000 zł | 20 000 zł | 0 zł | 0,00 zł |

Wszystkie aktywa w tabeli są kwalifikowane.

## Przypadki brzegowe

- Nadpłata większa niż saldo zamyka kredyt i nie tworzy ujemnego salda.
- Oprocentowanie 0% nie powoduje dzielenia przez zero.
- Kredyt w całości spłacony znika z sumy, ale zostaje w historii.
- Aktywo sprzedane lub dodane z datą wsteczną zmienia wykres tylko od tej daty.
- Notowanie w dzień wolny: używamy ostatniego wcześniejszego.
- Pierwsze uruchomienie bez danych pokazuje krótkie wprowadzenie i tryb demo.

## Czego nie robimy w tej wersji

Budżet domowy, symulacje „mam X PLN”, cele finansowe, kryptowaluty, import z banku, wydanie na Windows, porady inwestycyjne i podatkowe.

## Kiedy wersja jest gotowa

- Wszystkie przykłady liczbowe przechodzą jako testy.
- Test całej aplikacji dodaje aktywo i kredyt, włącza nadpłatę i sprawdza wynik na ekranie.
- Test dwóch kopii danych potwierdza, że zmiany łączą się bez strat.
- Aplikacja otwiera się na macOS i działa bez internetu na zapisanych danych.
