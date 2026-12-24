# Specyfikacja: import wyciągów bankowych

**Status:** 24 grudnia 2026 Mati zgodził się na import wyciągów z CSV, żeby nie wpisywać wydatków ręcznie, i napisał: „uwzględnij wszystkie popularne duże banki w polsce”. Zasady poniżej zaproponował Claude. Wszystkie kwoty i nazwy operacji są zmyślone.

## Cel

Rodzina pobiera historię konta z banku, wskazuje plik i po chwili ma wydatki z całego miesiąca, bez wpisywania i bez powtórzeń. Plik zostaje na komputerze, a aplikacja nie łączy się z bankiem.

## Jak to działa

1. Na ekranie „Wydatki” przycisk „Wczytaj z banku” otwiera import. Plik można wybrać albo upuścić.
2. Aplikacja sama rozpoznaje kodowanie, separator i kolumny. Gdy nie jest pewna, prosi o ich wskazanie.
3. Podgląd pokazuje, co zostanie dodane, z propozycją kategorii. Nic nie zapisuje się przed kliknięciem „Dodaj”.
4. Po zapisie można cały import cofnąć jednym przyciskiem.

## Banki i pliki

Nie ma osobnego kodu dla każdego banku. Aplikacja szuka wiersza z nazwami kolumn i dopasowuje je do słownika nazw, więc drobna zmiana w eksporcie nie psuje importu.

| Bank | Czego się spodziewamy |
| --- | --- |
| PKO BP | CSV z przecinkami, opis rozbity na kolumny bez nazw, sklep w polu „Lokalizacja” |
| Pekao | CSV ze średnikami, kolumny „Nadawca / Odbiorca” i „Tytułem” |
| Erste, dawny Santander | CSV z nazwami kolumn albo bez nich |
| ING | CSV ze średnikami, wstęp nad tabelą, kilka kolumn „Waluta” |
| mBank | CSV ze średnikami, wstęp nad tabelą, nazwy kolumn z `#`, waluta przy kwocie |
| Millennium | CSV z osobnymi kolumnami „Obciążenia” i „Uznania” |
| Alior | CSV z osobnym nadawcą i odbiorcą oraz kwotą w dwóch walutach |
| BNP Paribas | XLSX, czytany jest pierwszy arkusz |
| Credit Agricole, VeloBank | CSV rozpoznawany po ogólnych nazwach kolumn |
| Revolut | CSV z angielskimi nazwami, opłatą i stanem operacji |

**Nie sprawdziliśmy tego na prawdziwych plikach.** Banki nie publikują opisu eksportu historii dla klientów indywidualnych. Układy pochodzą z opisów innych programów i z wiedzy Claude, a testy używają zmyślonych plików o takim układzie. Gdy bank zapisze coś inaczej, kolumny można wskazać ręcznie.

Opisy, z których korzystaliśmy (streszczenia z wyszukiwarki, bez dostępu do samych stron): [PKO BP](https://ai-budget.pl/blog/pl/import-wyciagu-pko-bp/), [mBank](https://ai-budget.pl/blog/pl/import-wyciagu-mbank/), [Santander](https://docs.ksefnik.pl/parsery-bankowe/santander-csv/), [BNP Paribas](https://pomoc.fakturownia.pl/134301415-import-platnosci-bnp-paribas), [Credit Agricole](https://pomoc.fakturownia.pl/141820249-Import-platnosci-Credit-Agricole).

PDF, XLS i MT940 nie są obsługiwane. Przy PDF i XLS aplikacja mówi, jaki plik pobrać.

## Zasady

### Co jest wydatkiem

- Wydatek to operacja z minusem albo kwota w kolumnie obciążeń. Opłata z osobnej kolumny powiększa wydatek.
- Wpływy pomijamy, bo stałe dochody mają swój ekran. Zwrot ze sklepu to też wpływ, więc nie zmniejsza wydatków.
- Operacje w innej walucie niż PLN oraz odrzucone, cofnięte i oczekujące pomijamy.
- Aplikacja podaje, ile operacji pominęła i dlaczego.

### Powtórzenia

Każda operacja dostaje stały identyfikator z daty, kwoty i opisu z banku. Dwie takie same operacje w jednym pliku mają kolejne numery, więc zostają obie.

| Sytuacja | Co robi aplikacja |
| --- | --- |
| Ta sama operacja była już wczytana, także na innym komputerze | Pomija ją, nawet jeśli wydatek zmienił nazwę, kategorię lub kwotę |
| Wydatek jednorazowy wpisany ręcznie, ta sama kwota, do 3 dni różnicy | Pokazuje jako prawdopodobne powtórzenie, odznaczony |
| Wydatek cykliczny lub rata, kwota różna najwyżej o 2%, do 5 dni różnicy | Tak samo |
| Operacja wczytana z innego pliku, ta sama data i kwota, inny opis | Tak samo |
| Przelew między własnymi kontami, lokata, spłata karty, zasilenie Revoluta | Pokazuje odznaczony |
| Przelew do ZUS albo urzędu skarbowego, gdy w aplikacji jest jakiś dochód | Pokazuje odznaczony, bo składki i podatek są już odjęte od dochodu |

Jeden istniejący wydatek może pasować tylko do jednej operacji. Odznaczone operacje można dodać jednym kliknięciem.

### Nazwa i kategoria

- Nazwa to sprzedawca lub odbiorca, a gdy go brak, opis operacji bez numerów kart i zwrotów typu „zakup przy użyciu karty”.
- Kategorię bierzemy kolejno: z ostatniego wydatku o tej samej nazwie, ze słownika znanych sklepów i usług, z kategorii banku. Gdy nic nie pasuje, wydatek trafia do „Inne” i jest na górze podglądu.
- Porównując nazwy, pomijamy cyfry, wielkość liter i polskie znaki. Zmiana kategorii w podglądzie obejmuje wszystkie operacje o tej samej nazwie.

## Przykład

Dzisiaj jest 24 grudnia 2026. W aplikacji są już: czynsz 980 zł co miesiąc 10. dnia, leasing 2 800 zł 5. dnia, ręcznie wpisane paliwo 250 zł z 12 grudnia i wydatek „Zwierzak Poznań” z listopada w kategorii Dom.

| Data | Opis w pliku | Kwota | Wynik |
| --- | --- | --- | --- |
| 21.12 | BIEDRONKA 4521 POZNAŃ, zakup kartą | −184,37 zł | nowy, Jedzenie |
| 20.12 | ZWIERZAK POZNAŃ, zakup kartą | −96,00 zł | nowy, Dom, jak poprzednio |
| 19.12 | KSIĘGARNIA POD SOWĄ, zakup kartą | −54,90 zł | nowy, bez rozpoznanej kategorii |
| 18.12 | PRZELEW WŁASNY | −1 000,00 zł | odznaczony, własne konta |
| 15.12 | WYNAGRODZENIE | 5 919,88 zł | pominięty wpływ |
| 14.12 | ORLEN STACJA 77, zakup kartą | −250,00 zł | odznaczony, pasuje do paliwa z 12 grudnia |
| 10.12 | SPÓŁDZIELNIA MIESZKANIOWA | −985,40 zł | odznaczony, pasuje do czynszu |
| 07.12 | LEASING AUTO | −2 800,00 zł | odznaczony, pasuje do raty |
| 03.12 | ŻABKA Z1234, dwa razy | −12,50 zł | dwa nowe, Jedzenie |

Nowych jest 5, razem 184,37 + 96,00 + 54,90 + 2 × 12,50 = **360,27 zł**. Po zapisie ten sam plik nie daje już żadnego nowego wydatku.

## Przypadki brzegowe

- Usunięty wydatek pojawi się znowu jako nowy, gdy ten sam okres zostanie wczytany jeszcze raz.
- Jeśli rodzina wpisywała ręcznie sumę zakupów za cały miesiąc, import policzy je drugi raz. Aplikacja nie umie tego wykryć.
- Koszty firmy płacone z domowego konta wyglądają jak zwykłe zakupy. Skoro są już wpisane przy działalności, trzeba je odznaczyć.
- Dwie osoby mogą wczytać ten sam plik na dwóch komputerach. Wydatki się nie podwoją, a przy różnych kategoriach aplikacja zapyta, którą zachować.
- Plik większy niż 20 MB jest odrzucany.

## Zapis danych

Zaimportowany wydatek to zwykły wydatek jednorazowy, a jego identyfikator zaczyna się od `bank-`. Format danych się nie zmienia, więc starsze wersje aplikacji czytają go bez problemu.

## Czego nie robimy

Połączenia z bankiem, importu dochodów i sald, dzielenia jednej operacji na kategorie, własnych reguł kategorii i wykrywania wydatków cyklicznych.
