# Specyfikacja: dochód z działalności gospodarczej

**Status:** Mati zapowiedział tę opcję 23 grudnia 2026, a 24 grudnia zgodził się, żeby ją zrobić (cytaty w `docs/zalozenia.md`). Nie podał formy opodatkowania, więc aplikacja obsługuje wszystkie trzy, które można dziś wybrać. Zasady poniżej zaproponował Claude. Wszystkie kwoty są zmyślone.

## Cel

Osoba prowadząca jednoosobową działalność wpisuje przychód i koszty, a aplikacja mówi, ile z tego zostanie po składkach i podatku.

## Co wpisuje użytkownik

| Pole | Uwagi |
| --- | --- |
| Przychód miesięcznie | Bez VAT |
| Koszty miesięcznie | Bez VAT i bez składek ZUS |
| Forma opodatkowania | Skala, podatek liniowy albo ryczałt z wybraną stawką |
| Składki ZUS | Pełne, preferencyjne, Mały ZUS Plus z wpisaną podstawą albo tylko zdrowotna (etat z co najmniej minimalną pensją lub ulga na start) |
| Składka chorobowa | Dobrowolna |
| Od kiedy, do kiedy | Tak jak przy innych dochodach |

Gdy zmieniają się składki, na przykład po 24 miesiącach preferencyjnych, użytkownik kończy jeden wpis i dodaje następny.

## Jak liczymy

Stawki, kwoty i źródła są w `docs/zasady-podatkowe.md`.

| | Skala | Podatek liniowy | Ryczałt |
| --- | --- | --- | --- |
| Podstawa | Przychód − koszty − Fundusz Pracy − składki społeczne, razem z pensją | Tak samo, ale osobno od pensji, i minus składka zdrowotna do rocznego limitu | Przychód − składki społeczne − połowa składki zdrowotnej |
| Podatek | 12% i 32% | 19% | Stawka zależna od usługi |
| Składka zdrowotna | 9% dochodu, nie mniej niż minimum | 4,9% dochodu, nie mniej niż minimum | Stała kwota zależna od rocznego przychodu po składkach społecznych |
| Wspólne rozliczenie małżonków | Tak | Nie | Nie |

- **Na rękę = przychód − koszty − składki − podatek.** Przy ryczałcie koszty też odejmujemy, bo to wydane pieniądze, chociaż nie zmniejszają podatku.
- Składki społeczne zaokrąglamy do grosza co miesiąc, każdą osobno. Podstawę i podatek zaokrąglamy do pełnych złotych.
- Składkę zdrowotną liczymy od razu z całego roku, tak jak w rozliczeniu rocznym. W trakcie roku miesięczne wpłaty mogą być inne.
- Każdą składkę przypisujemy do miesiąca, za który jest należna, chociaż płaci się ją w następnym.
- Fundusz Pracy płaci się tylko od podstawy co najmniej równej płacy minimalnej, więc nie ma go przy składkach preferencyjnych.
- Podstawa Małego ZUS Plus zostaje między podstawą preferencyjną a pełną, nawet gdy wpisano inną.
- Kilka działalności jednej osoby: składki społeczne liczymy raz, od najwyższej podstawy, a zdrowotną osobno dla każdej formy. Przy kilku stawkach ryczałtu odliczenia dzielimy proporcjonalnie do przychodu.
- Strata z działalności nie zmniejsza podatku od pensji. Nie przenosimy jej na kolejny rok.
- **IKZE:** w roku z działalnością obowiązuje wyższy limit. Wpłatę odliczamy najpierw od tego dochodu, od którego da większą oszczędność. Od ryczałtu z najmu prywatnego jej nie odliczamy.
- W prognozie miesiąca przychód i koszty są dokładne, a składki i podatek są częścią rocznej kwoty, proporcjonalną do przychodu.

## Co widać

- W „Dochodach i podatku” działalność jest kolejnym rodzajem dochodu, a formularz pokazuje jej pola dopiero po wyborze tego rodzaju.
- Gdy osoba ma etat z pensją co najmniej minimalną, formularz podpowiada, że wystarczy sama składka zdrowotna.
- Tabela „Skąd ta kwota” ma dodatkowe wiersze tylko wtedy, gdy jest działalność.
- Gdy forma opodatkowania wyklucza wspólne rozliczenie, aplikacja to pisze i liczy podatek osobno.

## Przykłady liczbowe

Kwoty policzył osobny skrypt na liczbach dziesiętnych. Każdy przykład jest testem.

### 20 000 zł przychodu i 4 000 zł kosztów miesięcznie, pełne składki z chorobową

| Rok i forma | Składki społeczne | Fundusz Pracy | Zdrowotna | Podstawa | Podatek | Na rękę w roku |
| --- | --- | --- | --- | --- | --- | --- |
| 2026, skala | 21 459,48 zł | 1 661,64 zł | 15 199,10 zł | 168 879 zł | 26 441 zł | 127 238,78 zł |
| 2026, liniowy | 21 459,48 zł | 1 661,64 zł | 8 275,07 zł | 160 604 zł | 30 515 zł | 130 088,81 zł |
| 2026, ryczałt 12% | 21 459,48 zł | 1 661,64 zł | 9 966,96 zł | 213 557 zł | 25 627 zł | 133 284,92 zł |
| 2027, skala | 22 855,92 zł | 1 769,88 zł | 15 063,68 zł | 167 374 zł | 25 960 zł | 126 350,52 zł |
| 2027, liniowy | 22 855,92 zł | 1 769,88 zł | 8 201,34 zł | 159 173 zł | 30 243 zł | 128 929,86 zł |
| 2027, ryczałt 12% | 22 855,92 zł | 1 769,88 zł | 9 966,96 zł | 212 161 zł | 25 459 zł | 131 948,24 zł |

Przy podatku liniowym w 2026 roku wpłata 20 000 zł na IKZE daje odliczenie 16 956 zł, bo tyle wynosi limit. Podatek spada do 27 293 zł.

### Miesięczne składki społeczne z chorobową

| Podstawa | Składki | Fundusz Pracy |
| --- | --- | --- |
| 5 652 zł, pełna w 2026 | 1 788,29 zł | 138,47 zł |
| 1 441,80 zł, preferencyjna w 2026 | 456,18 zł | – |
| 3 000 zł, Mały ZUS Plus w 2026 | 949,20 zł | – |
| 6 019,80 zł, pełna w 2027 | 1 904,66 zł | 147,49 zł |
| 1 485 zł, preferencyjna w 2027 | 469,85 zł | – |

### Etat i działalność na skali w 2026 roku

Pensja 14 000 zł brutto, a z działalności 5 000 zł przychodu, 1 000 zł kosztów i tylko składka zdrowotna. 9% z 48 000 zł to 4 320 zł, mniej niż roczne minimum 5 072,90 zł, więc obowiązuje minimum. Podstawa wynosi 189 967 zł, podatek 33 189 zł, a na rękę zostaje 141 658,30 zł, czyli 11 804,86 zł miesięcznie.

### Pozostałe

- **Start w październiku 2026**, podatek liniowy, 10 000 zł przychodu, 2 000 zł kosztów, składki preferencyjne: społeczne 1 368,54 zł, zdrowotna 1 297,62 zł (minimum za trzy miesiące), podstawa 21 334 zł, podatek 4 053 zł.
- **Dwie stawki ryczałtu**, 12 000 zł po 12% i 4 000 zł po 8,5%, pełne składki w 2026 roku: podstawa 124 168 zł + 41 389 zł, podatek 18 418 zł.
- **IKZE przy pensji 8 200 zł i podatku liniowym**: wpłata 10 000 zł odliczona od działalności oszczędza 1 900 zł, a od pensji oszczędziłaby 1 200 zł.

## Przypadki brzegowe

- Miesiąc bez przychodu: składki i tak są należne.
- Koszty i składki wyższe niż przychód: podatek wynosi 0 zł, a aplikacja mówi, ile brakuje.
- Przychód równy progowi składki zdrowotnej należy do niższego progu.
- Małżonkowie z najmem prywatnym nadal mogą rozliczyć się razem.

## Zapis danych

Dochód dostaje nowy rodzaj `business` z warunkami działalności. Stare dane otwierają się bez zmian. Komputer ze starszą wersją aplikacji pokaże, że nie może odczytać części plików, a po aktualizacji wczyta je w całości.

## Czego nie robimy

Karty podatkowej (nowe firmy nie mogą jej wybrać), IP Box, wakacji składkowych, amortyzacji, rozliczania straty z poprzednich lat, daniny solidarnościowej, limitu przychodów dla ryczałtu, stawki 12,5% dla najmu w ramach firmy, spółek, VAT i terminów płatności. Aplikacja nie sprawdza, czy ktoś ma prawo do wybranej ulgi w składkach.
