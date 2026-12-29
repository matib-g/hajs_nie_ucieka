# Specyfikacja: ceny ETF-ów i akcji

**Status:** 24 grudnia 2026 Mati wybrał EODHD, a potem poprosił, żeby konto było opcjonalne:

> jeśli chodzi o pobieranie cen to EODHD powinno być opcjonalne - powinna być możliwość używania aplikacji bez tego konta i ręcznego wpisywania cen lub przez Yahoo

Szczegóły zasad zaproponował Claude. Wszystkie ceny w przykładach są zmyślone.

## Cel

Cena ETF-u lub akcji aktualizuje się sama, więc majątek nie zatrzymuje się na dniu ostatniego wpisu. Kto woli wpisywać ceny ręcznie, nie musi niczego włączać.

## Skąd są ceny

Każdy komputer wybiera źródło w Ustawieniach. Na początku ceny wpisuje się ręcznie, a aplikacja nie pyta żadnej giełdy.

| | Ręcznie | Yahoo Finance | EODHD |
| --- | --- | --- | --- |
| Konto | Niepotrzebne | Niepotrzebne | Darmowe, z kluczem |
| Warunki | – | Źródło nieoficjalne. [Regulamin](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html) zabrania pobierania automatem bez zgody | [Użytek prywatny jednej osoby](https://eodhd.com/help/personal-use) |
| Limit | – | Nieznany. Yahoo potrafi odmówić | [20 zapytań dziennie](https://eodhd.com/financial-apis/api-limits) |
| Historia | Tyle, ile wpiszecie | Dwa lata na wykresie | [Ostatni rok](https://eodhd.com/financial-apis/api-for-historical-data-and-volumes) |

Aplikacja mówi o warunkach Yahoo i EODHD przy samym wyborze. Stooq odpadł, bo [wymaga klucza i ma nieopisany limit](https://apis.io/rate-limits/stooq/stooq-rate-limits/).

Aplikacja używa cen zamknięcia z zakończonych sesji. Ceny na żywo nie są potrzebne do śledzenia majątku.

### Pobrane ceny zostają na jednym komputerze

Darmowy plan EODHD jest przeznaczony dla jednej osoby, a jego zasady nie pozwalają przekazywać klucza ani cen, także w rodzinie. Dlatego:

- wybór źródła, klucz i pobrane ceny leżą w pliku na tym komputerze, a nie we wspólnym folderze,
- plik jest zaszyfrowany kluczem portfela, bo widać w nim, co rodzina posiada. W portfelu bez hasła to szyfrowanie niczego nie chroni,
- na każdym komputerze źródło wybiera się osobno. Aplikacja nie sprawdza, do kogo należy klucz,
- komputer bez źródła pokazuje ostatnią cenę wpisaną ręcznie albo cenę zakupu, więc wartość majątku na dwóch komputerach może się różnić.

Połączenie aktywa z giełdą jest wspólne i nie zależy od źródła. Symbol zapisujemy po swojemu, na przykład `VWCE.XETRA`, a dla Yahoo zamieniamy końcówkę na `VWCE.DE`. Źródło można więc zmienić bez łączenia aktywów od nowa.

### Co wysyła aplikacja

Symbol pozycji i dzień, od którego brakuje cen, a przy wyszukiwaniu wpisany tekst. Do EODHD trafia też klucz. Dzień wynika z daty ostatniej pobranej ceny, nigdy z daty zakupu. Kwoty i liczba jednostek nie opuszczają komputera. Źródło wie jednak, o które symbole pyta ten komputer, i aplikacja o tym mówi.

## Jak to działa

1. W Ustawieniach wybiera się źródło. EODHD prosi o klucz, który można potem zmienić.
2. Przy dodawaniu lub edycji ETF-u wpisuje się nazwę, symbol albo ISIN i wybiera giełdę z listy. Lista pokazuje ostatnią cenę, żeby było widać, czy to właściwa pozycja. Akcje pojedynczych spółek dodaje się tak samo. Jeśli nazwa aktywa jest pusta, aplikacja wpisuje nazwę z giełdy.
3. Ceny pobierają się od razu po połączeniu z giełdą, po otwarciu portfela i raz każdego nowego dnia. Przycisk „Odśwież notowania” robi to samo na życzenie, razem z kursami NBP.
4. Cenę zawsze można wpisać ręcznie, także przy włączonym źródle.

## Zasady

- Wartość = liczba jednostek × cena zamknięcia × kurs NBP z tego dnia lub ostatni wcześniejszy.
- Wygrywa najnowsza cena. Z tego samego dnia ręczna jest ważniejsza niż giełdowa, a giełdowa niż cena zakupu. Ręczna cena obowiązuje więc do następnego notowania.
- O pozycję pytamy tylko wtedy, gdy brakuje ceny z ostatniego dnia roboczego przed dzisiaj, i najwyżej raz dziennie po udanej odpowiedzi. Najpierw pytamy o pozycje z najstarszą ceną, więc przy ponad 20 pozycjach reszta pobierze się następnego dnia.
- Zapisujemy ostatnią cenę każdego miesiąca i najnowszą. Tyle wystarcza wykresom.
- Bierzemy cenę bez korekty o późniejsze dywidendy.
- Londyn podaje część cen w pensach. Aplikacja dzieli je przez 100 i używa kursu funta. Yahoo oznacza je `GBp`, co sprawdziliśmy. Przy EODHD zakładamy `GBX`, więc cenę z Londynu warto porównać z ceną u brokera.
- Pozycje w walutach spoza listy z `rodzaje-aktywow.md` nie pojawiają się w wynikach, bo aplikacja nie ma do nich kursu.
- Z tego samego źródła pochodzą ceny srebra, platyny i palladu (`rodzaje-aktywow.md`).
- Połączenie z giełdą ustawia też walutę ręcznych cen, ale tylko wtedy, gdy nie ma jeszcze żadnej ręcznej ceny.

## Przykłady

**ETF w euro.** 10 jednostek, cena 120,00 EUR z 23 grudnia, kurs 4,25 zł: 10 × 120 × 4,25 = **5 100 zł**.

**ETF w pensach.** 10 jednostek, cena 8 000 GBX, czyli 80 GBP, kurs 5,00 zł: 10 × 80 × 5 = **4 000 zł**.

**Pierwszeństwo.** Cena giełdowa 120 EUR z 22 grudnia, ręczna 118 EUR z 23 grudnia, giełdowa 121 EUR z 23 grudnia. Dnia 22 obowiązuje 120, dnia 23 ręczna 118. Gdy przyjdzie cena z 24 grudnia, zastąpi ręczną.

**Kiedy pytamy.** W poniedziałek 28 grudnia 2026 wystarcza cena z piątku 25 grudnia lub nowsza. Cena z 23 grudnia wywołuje zapytanie o ceny od 23 grudnia.

## Gdy coś się nie uda

| Sytuacja | Co widać |
| --- | --- |
| Brak internetu przy otwarciu | Nic, zostają ostatnie ceny z datą |
| Brak internetu po kliknięciu przycisku | Informacja, że zostają ostatnie znane ceny |
| Zły klucz EODHD | Prośba o sprawdzenie klucza w Ustawieniach |
| Wykorzystany limit albo odmowa | Informacja, że zostają ostatnie ceny, a jutro aplikacja spróbuje ponownie |
| Pozycja, której źródło nie zna | Informacja o jednej z pozycji, pozostałe się pobierają |

## Zapis danych

- Aktywo ma nowe pole `listing`: symbol i waluta notowania albo `null`. Dane ze starszych wersji nie mają tego pola i otwierają się jak dotąd.
- Starsza wersja aplikacji też otworzy nowe dane, ale po edycji aktywa zgubi połączenie z giełdą.
- Wybór źródła, klucz i ceny są w pliku `market-….json` w folderze ustawień programu. Uszkodzony plik oznacza tylko ponowny wybór źródła i pobranie cen.

## Czego nie robimy

Cen na żywo, dywidend, wykrywania podziału akcji, automatycznych cen obligacji i funduszy spoza giełdy oraz zakupu płatnego planu. Po podziale akcji trzeba poprawić liczbę jednostek.

## Kiedy funkcja jest gotowa

- Przykłady powyżej są testami.
- Test całej aplikacji podstawia zmyślone odpowiedzi: raz z cenami wpisanymi ręcznie, potem z Yahoo, a w drugim portfelu z EODHD i drugim komputerem, który nie widzi klucza.
- Odpowiedzi Yahoo obejrzeliśmy na kilku prawdziwych zapytaniach. Format cen EODHD sprawdziliśmy na publicznym kluczu demonstracyjnym. Wyszukiwanie EODHD z nim nie działa, więc jego format pochodzi z [dokumentacji](https://eodhd.com/financial-apis/search-api-for-stocks-etfs-mutual-funds).
