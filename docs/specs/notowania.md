# Specyfikacja: ceny ETF-ów i akcji

**Status:** Mati wybrał źródło EODHD 24 grudnia 2026. Szczegóły zasad zaproponował Claude. Wszystkie ceny w przykładach są zmyślone.

## Cel

Cena ETF-u lub akcji aktualizuje się sama, więc majątek nie zatrzymuje się na dniu ostatniego wpisu. Kto woli wpisywać ceny ręcznie, nie musi niczego zakładać.

## Źródło

| | EODHD | Yahoo Finance | Stooq |
| --- | --- | --- | --- |
| Konto | Darmowe, z kluczem | Niepotrzebne | Klucz po przepisaniu kodu z obrazka |
| Warunki | [Użytek prywatny dozwolony](https://eodhd.com/help/personal-use) | [Zakaz pobierania automatem bez zgody](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html) | Limitu nie opisano |
| Limit | [20 zapytań dziennie](https://eodhd.com/financial-apis/api-limits), [dowolny symbol, ostatni rok historii](https://eodhd.com/financial-apis/api-for-historical-data-and-volumes) | Nieznany | Nieznany |
| Giełdy | [Ponad 60, w tym Warszawa, Xetra i Londyn](https://eodhd.com/list-of-stock-markets) | Bardzo wiele | Wiele |

Aplikacja używa cen zamknięcia z zakończonych sesji. Ceny na żywo nie są potrzebne do śledzenia majątku.

### Klucz i pobrane ceny zostają na jednym komputerze

Darmowy plan EODHD jest przeznaczony dla jednej osoby, a jego [zasady](https://eodhd.com/help/personal-use) nie pozwalają przekazywać klucza ani pobranych cen, także w rodzinie. Własne urządzenia tej osoby są dozwolone. Dlatego:

- klucz i ceny leżą w pliku na tym komputerze, a nie we wspólnym folderze,
- plik jest zaszyfrowany kluczem portfela, bo widać w nim, co rodzina posiada,
- na każdym komputerze klucz wpisuje się osobno. Aplikacja nie sprawdza, do kogo należy,
- komputer bez klucza pokazuje ostatnią cenę wpisaną ręcznie albo cenę zakupu, więc wartość majątku na dwóch komputerach może się różnić.

### Co wysyła aplikacja

Klucz, symbol pozycji, na przykład `VWCE.XETRA`, i dzień, od którego brakuje cen, a przy wyszukiwaniu wpisany tekst. Dzień wynika z daty ostatniej pobranej ceny, nigdy z daty zakupu. Kwoty i liczba jednostek nie opuszczają komputera. EODHD wie jednak, o które symbole pyta dane konto, i aplikacja o tym mówi.

## Jak to działa

1. W Ustawieniach wkleja się klucz EODHD. Można go zmienić lub usunąć.
2. Przy dodawaniu lub edycji ETF-u wpisuje się nazwę, symbol albo ISIN i wybiera giełdę z listy. Lista pokazuje ostatnią cenę, żeby było widać, czy to właściwa pozycja.
3. Ceny pobierają się po otwarciu portfela i raz każdego nowego dnia. Przycisk „Odśwież notowania” robi to samo na życzenie, razem z kursami NBP.
4. Cenę można dalej wpisać ręcznie.

## Zasady

- Wartość = liczba jednostek × cena zamknięcia × kurs NBP z tego dnia lub ostatni wcześniejszy.
- Wygrywa najnowsza cena. Z tego samego dnia ręczna jest ważniejsza niż giełdowa, a giełdowa niż cena zakupu. Ręczna cena obowiązuje więc do następnego notowania.
- O pozycję pytamy tylko wtedy, gdy brakuje ceny z ostatniego dnia roboczego przed dzisiaj, i najwyżej raz dziennie po udanej odpowiedzi. Najpierw pytamy o pozycje z najstarszą ceną, więc przy ponad 20 pozycjach reszta pobierze się następnego dnia.
- Zapisujemy ostatnią cenę każdego miesiąca i najnowszą. Tyle wystarcza wykresom.
- Bierzemy cenę z danego dnia, a nie cenę skorygowaną o późniejsze dywidendy.
- Londyn podaje część cen w pensach (GBX). Aplikacja dzieli je przez 100 i używa kursu funta. Zakłada, że EODHD oznacza takie pozycje jako GBX. Nie sprawdziliśmy tego, bo wymaga to klucza, więc przy pozycjach z Londynu warto porównać cenę na liście z ceną u brokera.
- Pozycje w walutach innych niż PLN, EUR, USD, GBP i CHF nie pojawiają się w wynikach, bo aplikacja nie ma do nich kursu.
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
| Zły klucz | Prośba o sprawdzenie klucza w Ustawieniach |
| Wykorzystany limit | Informacja, że reszta pobierze się jutro |
| Nieznany symbol lub pozycja poza planem | Informacja o jednej z pozycji, pozostałe się pobierają |

## Zapis danych

- Aktywo ma nowe pole `listing`: symbol i waluta notowania albo `null`. Dane ze starszych wersji nie mają tego pola i otwierają się jak dotąd.
- Starsza wersja aplikacji też otworzy nowe dane, ale po edycji aktywa zgubi połączenie z giełdą.
- Ceny i klucz są w pliku `market-….json` w folderze ustawień programu. Uszkodzony plik oznacza tylko ponowne wpisanie klucza i pobranie cen.

## Czego nie robimy

Cen na żywo, dywidend, wykrywania podziału akcji, automatycznych cen obligacji i funduszy spoza giełdy oraz zakupu płatnego planu. Po podziale akcji trzeba poprawić liczbę jednostek.

## Kiedy funkcja jest gotowa

- Przykłady powyżej są testami.
- Test całej aplikacji podstawia zmyślone odpowiedzi EODHD: dodaje klucz, znajduje ETF, pobiera cenę, uruchamia aplikację ponownie i sprawdza, że drugi komputer nie widzi klucza.
- Format cen sprawdziliśmy na publicznym kluczu demonstracyjnym EODHD. Wyszukiwanie z nim nie działa, więc jego format pochodzi z [dokumentacji](https://eodhd.com/financial-apis/search-api-for-stocks-etfs-mutual-funds).
