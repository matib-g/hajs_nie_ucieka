# Specyfikacja pierwszej wersji: majątek, zobowiązania, wydatki i dochody

**Status:** 23 grudnia 2026 Mati zaakceptował wygląd szkicu, poprosił o dodanie wydatków i pozwolił po tej zmianie zacząć budowę. Szczegóły zasad zaproponował Claude. Wszystkie kwoty są zmyślone.

## Cel

Rodzina otwiera program i w kilka sekund wie, ile ma, ile jest winna i czy majątek netto rośnie. Przy każdym kredycie może sprawdzić, co da nadpłata. Przy stałych dochodach widzi, jaki podatek zapłaci za rok, a w wydatkach, na co poszły pieniądze i co jest jeszcze zaplanowane.

## Ekrany

1. **Majątek:** wartość netto, zmiana w wybranym okresie, wykres w czasie, podział na klasy aktywów z udziałem procentowym oraz lista aktywów i zobowiązań. Każda pozycja otwiera swój ekran.
2. **Aktywo:** wykres wartości z zaznaczonymi zakupami i wycenami, transakcje, zapłacona kwota, zysk, udział w aktywach, właściciel i konto (zwykłe, IKE, IKZE lub OKI).
3. **Zobowiązanie:** wykres salda, raty z podziałem na kapitał i odsetki, data spłaty, harmonogram i kalkulator nadpłaty.
4. **Wydatki:** miesiące obok siebie, zapłacone i zaplanowane wydatki, kategorie, lista na wybrany miesiąc, wydatki cykliczne i jeden formularz dodawania.
5. **Dochody i podatek:** lista stałych dochodów, dodawanie kolejnych, podatek za rok i jego wyliczenie krok po kroku.
6. **Konta podatkowe:** aktywa na IKE, IKZE i OKI z wartością, wpłaty i pozostały limit IKE i IKZE dla każdej osoby, szacowany podatek od OKI.
7. **Ustawienia:** folder danych, klucz odzyskiwania, osoby, źródła notowań.

Na dole każdego ekranu jest tekst „Stworzył Mateusz Nowicki-Gorol”. Imię i nazwisko to link do profilu autora na LinkedInie. Otwiera się w przeglądarce, a okno aplikacji nie może otworzyć żadnego innego adresu.

## Zasady działania

### Majątek

- Wartość netto to suma aktywów minus suma zobowiązań. Wszystko pokazujemy w PLN.
- Każda wartość ma datę i źródło: notowanie, wpis ręczny albo obliczenie.
- Między dwiema datami obowiązuje ostatnia znana wartość. Dane z przyszłości nie wpływają na przeszłość.
- Gdy pobieranie notowań zawiedzie, zostaje ostatnia cena z widoczną datą.
- Wpis ręczny ma pierwszeństwo przed notowaniem z tego samego dnia.
- Udział klasy to jej wartość podzielona przez sumę aktywów. Zobowiązania nie zmniejszają udziałów. Podział można też pokazać bez nieruchomości.
- Zmiana wartości pozycji osobno pokazuje nowe zakupy, żeby wpłata nie wyglądała jak zysk.
- Zysk to obecna wartość minus zapłacona kwota, przed podatkiem.

| Typ aktywa | Skąd wartość |
| --- | --- |
| Konto, lokata | Saldo wpisane ręcznie |
| ETF, akcje | Liczba sztuk × cena × kurs NBP |
| Obligacje skarbowe | Wartość nominalna i odsetki narosłe do dziś |
| Złoto | Gramy czystego złota × cena NBP. Cena w skupie może być inna |
| Nieruchomość, samochód | Wycena wpisana ręcznie |

Konta walutowe, pozostałe kruszce, inne rzeczy i dokładniejszy podział opisuje `rodzaje-aktywow.md`.

### Zobowiązania

- Oprocentowanie miesięczne to stopa roczna / 12. Bank może liczyć odsetki dziennie, więc wynik jest przybliżeniem i aplikacja to pisze.
- Kwoty zaokrąglamy do grosza w każdym miesiącu. Ostatnia rata wyrównuje różnicę.
- Raty mogą być równe albo malejące.
- Kredyt ze zmienną stopą ma listę stóp z datami. Po zmianie stopy ratę liczymy na nowo dla pozostałego okresu. To samo dotyczy końca okresu stałej stopy.
- Nadpłata może być jednorazowa albo comiesięczna. Użytkownik wybiera krótszy okres albo niższą ratę.
- Prowizję za nadpłatę wpisuje użytkownik. Domyślnie wynosi 0 zł i jest pokazana osobno od odsetek.
- Leasing ma opłatę wstępną, raty i wykup. W tej wersji nie ma nadpłaty leasingu, bo warunki zależą od umowy.

### Wydatki

- Wydatek ma nazwę, kategorię, kwotę, datę i powtarzanie: jednorazowo, co miesiąc, co kwartał albo co rok.
- Data do dziś oznacza wydatek zapłacony, a data z przyszłości zaplanowany. Każde wystąpienie można oznaczyć inaczej, na przykład gdy rachunek nie został zapłacony w terminie.
- Gdy miesiąc nie ma danego dnia, wydatek przypada na ostatni dzień miesiąca. Kolejne wystąpienia liczymy zawsze od pierwszej daty.
- Zakończenie wydatku cyklicznego usuwa przyszłe wystąpienia i zostawia historię.
- Raty kredytów i leasingu pojawiają się w wydatkach same, na podstawie zobowiązań, więc nie trzeba ich wpisywać drugi raz.
- Miesiąc porównujemy ze średnią z trzech wcześniejszych pełnych miesięcy, w których był choć jeden wydatek.
- Nadwyżkę lub niedobór miesiąca opisuje `prognoza-budzetu.md`.

### Dochody i podatek

- Dochód ma nazwę, rodzaj, osobę i kwotę miesięczną. Rodzaje: umowa o pracę (brutto), najem prywatny i inny dochód według skali (po kosztach).
- Stawki i progi pochodzą z `docs/zasady-podatkowe.md`, z rokiem obowiązywania.
- Składki zaokrąglamy do grosza co miesiąc, a podstawę i podatek roczny do pełnych złotych.
- Użytkownik włącza wspólne rozliczenie i odliczenie IKZE. Aplikacja pokazuje, ile każde z nich oszczędza.
- Wynik to podatek za cały rok. Aplikacja wyjaśnia, że zaliczki od pensji pobiera pracodawca.
- Dla innego dochodu nie liczymy składek i aplikacja to pisze.
- Ulgi opisuje `ulgi-podatkowe.md`, a działalność gospodarczą `dzialalnosc-gospodarcza.md`.

### Smaczki

- Każdy dział ma kolor i giloszowy wzór jak na banknocie.
- Grosik wodzi oczami za kursorem, śpi od 22 do 6, a kliknięty próbuje uciec. Dymek pojawia się dopiero, gdy wróci, i mówi coś przydatnego o majątku. Bez kliknięcia Grosik odzywa się tylko w pustym portfelu i przez sen.
- Przy nadpłacie Grosik biegnie po osi spłaty do nowej daty końca.
- Odświeżanie notowań ma żartobliwe komunikaty, a wykres zaznacza okrągłe progi majątku.
- Animacje trwają najwyżej około dwóch sekund, nie blokują pracy i znikają przy systemowym ograniczeniu ruchu.

### Konta podatkowe

- Limity i stawki pochodzą z `docs/zasady-podatkowe.md` i mają rok obowiązywania.
- Limit IKE i IKZE liczymy osobno dla każdej osoby.
- Wartość konta i tegoroczne wpłaty to dwa osobne wpisy. Wartość liczy się do majątku, a wpłaty zmniejszają pozostały limit. Aplikacja nie zgaduje wpłat z wartości ani z zakupów, tylko o nie pyta, gdy konto ma wartość, a w tym roku nie ma żadnej wpłaty.
- Podatek od OKI jest szacunkiem na podstawie średniej wartości w roku.

### Dane

- Dane są zaszyfrowane wspólnym hasłem, chyba że rodzina wybierze portfel bez hasła (`dostep-i-samouczek.md`). Aplikacja działa bez internetu.
- Przy tworzeniu portfela aplikacja pokazuje klucz odzyskiwania: 32 znaki, w 8 grupach po 4. Można go wydrukować od razu i później, zawsze po zalogowaniu.
- „Nie pamiętam hasła” przyjmuje klucz i ustala nowe hasło. Dane zostają, stare hasło przestaje działać na wszystkich komputerach, a klucz działa dalej.
- W Ustawieniach można utworzyć nowy klucz po podaniu obecnego hasła. Poprzedni przestaje wtedy działać. Tak samo dodaje się klucz do portfela, który go jeszcze nie ma.
- Zmiany z dwóch komputerów łączą się bez utraty wpisów. Zmiana tej samej pozycji w dwóch miejscach wywołuje pytanie, którą wersję zachować.
- Przenoszenie portfela między komputerem a Dyskiem Google opisuje `przenoszenie-danych.md`.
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

### Wydatki w grudniu 2026

Dzisiaj jest 23 grudnia. Co miesiąc od lipca: raty 2 700,83 zł, 1 400 zł i 900 zł (5. dnia), czynsz 980 zł (10.), internet 165 zł (15.) oraz filmy i muzyka 89 zł (28.). Jednorazowo:

| Miesiąc | Wydatki jednorazowe | Suma miesiąca |
| --- | --- | --- |
| Wrzesień | 2 530 zł + 480 zł | 9 244,83 zł |
| Październik | 2 475 zł + 545 zł | 9 254,83 zł |
| Listopad | 2 590 zł + 505 zł + 1 650 zł | 10 979,83 zł |
| Grudzień | 2 140 zł + 430 zł + 1 200 zł + 350 zł (31 grudnia) | 10 354,83 zł |

W grudniu zapłacone jest 9 915,83 zł, a zaplanowane 439 zł. Średnia z trzech poprzednich miesięcy to 9 826,50 zł, więc grudzień jest droższy o 528,33 zł.

Wydatek co miesiąc od 31 stycznia 2027 przypada na 28 lutego, a potem znowu na 31 marca.

### Udział klas aktywów

| Klasa | Wartość | Udział |
| --- | --- | --- |
| Nieruchomości | 690 000 zł | 68,9% |
| ETF-y i akcje | 115 950 zł | 11,6% |
| Konta i lokaty | 68 400 zł | 6,8% |
| Samochody | 58 000 zł | 5,8% |
| Obligacje | 42 300 zł | 4,2% |
| Złoto | 26 900 zł | 2,7% |
| **Razem** | **1 001 550 zł** | **100,0%** |

### Podatek za 2026 rok

Anna zarabia 8 200 zł brutto miesięcznie i wpłaciła 4 500 zł na IKZE. Piotr zarabia 14 000 zł brutto miesięcznie, wpłacił 11 304 zł na IKZE i rozlicza najem za 1 500 zł miesięcznie.

| | Anna | Piotr |
| --- | --- | --- |
| Podstawa po składkach, kosztach i IKZE | 77 409 zł | 130 663 zł |
| Podatek według skali, osobno | 5 689 zł | 14 212 zł |

| Wariant | Skala | Ryczałt od najmu | Razem |
| --- | --- | --- | --- |
| Osobno, z IKZE | 19 901 zł | 1 530 zł | 21 431 zł |
| Wspólnie, z IKZE | 17 769 zł | 1 530 zł | **19 299 zł** |
| Osobno, bez IKZE | 24 058 zł | 1 530 zł | 25 588 zł |
| Wspólnie, bez IKZE | 19 665 zł | 1 530 zł | 21 195 zł |

Składki ZUS wynoszą razem 36 523,44 zł, a zdrowotne 20 688,84 zł. W wariancie wspólnym z IKZE zostaje na rękę 207 888,72 zł rocznie, licząc przed wpłatami na IKZE.

## Przypadki brzegowe

- Dochód równy zero lub usunięty nie daje ujemnego podatku.
- Pensja powyżej rocznego limitu składek emerytalnej i rentowej zatrzymuje te składki w trakcie roku.
- Nadpłata większa niż saldo zamyka kredyt i nie tworzy ujemnego salda.
- Oprocentowanie 0% nie powoduje dzielenia przez zero.
- Kredyt w całości spłacony znika z sumy, ale zostaje w historii.
- Aktywo sprzedane lub dodane z datą wsteczną zmienia wykres tylko od tej daty.
- Notowanie w dzień wolny: używamy ostatniego wcześniejszego.
- Pierwsze uruchomienie bez danych pokazuje krótkie wprowadzenie i tryb demo.

## Czego nie robimy w tej wersji

Limity budżetu na kategorie (później opisane w `limity-wydatkow.md`), działalność gospodarcza (później opisana w `dzialalnosc-gospodarcza.md`), ulgi w podatku (później opisane w `ulgi-podatkowe.md`), symulacje „mam X PLN” (później opisane w `symulacja.md`), cele finansowe (później opisane w `cele-finansowe.md`), kryptowaluty, import z banku (później opisany w `import-z-banku.md`), wydanie na Windows (doszło później), porady inwestycyjne i podatkowe.

## Kiedy wersja jest gotowa

- Wszystkie przykłady liczbowe przechodzą jako testy.
- Test całej aplikacji dodaje aktywo, kredyt i wydatek, włącza nadpłatę i sprawdza wynik na ekranie.
- Test dwóch kopii danych potwierdza, że zmiany łączą się bez strat.
- Aplikacja otwiera się na macOS i działa bez internetu na zapisanych danych.
