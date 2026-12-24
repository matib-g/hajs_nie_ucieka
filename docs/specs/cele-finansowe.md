# Specyfikacja: cele finansowe

**Status:** Mati poprosił o „możliwość ustawienia celów finansowych” 23 grudnia 2026 i potwierdził kolejność prac 24 grudnia (cytaty w `docs/zalozenia.md`). Nie opisał szczegółów, więc wszystkie zasady poniżej zaproponował Claude. Wszystkie kwoty są zmyślone.

## Cel

Rodzina zapisuje, na co odkłada, ile potrzebuje i na kiedy. Aplikacja pokazuje, ile już jest, ile trzeba odkładać co miesiąc i czy obecne tempo wystarczy.

## Czym jest cel

Cel ma nazwę, kwotę, opcjonalny termin i jeden z dwóch sposobów liczenia:

| Sposób | Skąd wiadomo, ile już jest | Przykład |
| --- | --- | --- |
| Wpłaty na cel | Suma wpłat minus wypłaty, które rodzina zapisuje przy celu | Wakacje, remont, poduszka finansowa |
| Wartość aktywów | Obecna wartość wybranych aktywów, przed podatkiem | 100 000 zł na IKE |

Wpłata na cel to nie przelew. Mówi tylko, jaka część pieniędzy z kont jest na ten cel, więc nie zmienia majątku ani prognozy miesiąca.

## Jak liczymy

- **Brakuje** = kwota celu − to, co już jest, nie mniej niż zero.
- **Ile miesięcznie** = brakująca kwota / liczba pełnych miesięcy od dziś do terminu, w górę do pełnych złotych. Gdy do terminu został mniej niż miesiąc, potrzebna jest od razu cała brakująca kwota.
- **Tempo** = średni miesięczny przyrost z ostatnich pełnych miesięcy, najwyżej sześciu. Miesiąc pierwszej wpłaty się nie liczy, bo zwykle zawiera pieniądze odłożone wcześniej. Przy aktywach tempo obejmuje też zmianę cen, a pierwszy jest miesiąc, w którym pojawiło się najnowsze z wybranych aktywów.
- **Kiedy koniec** = dziś + tyle miesięcy, ile trzeba przy obecnym tempie. Gdy wychodzi ponad 100 lat albo tempo nie jest dodatnie, daty nie ma.

| Stan | Kiedy |
| --- | --- |
| Osiągnięty | Jest co najmniej tyle, ile wynosi cel |
| Po terminie | Termin minął, a kwoty brakuje |
| Zdążycie | Koniec przy obecnym tempie wypada najpóźniej w terminie |
| Za wolno | Koniec wypada po terminie albo tempo nie jest dodatnie |
| Bez oceny | Cel nie ma terminu albo nie minął jeszcze pełny miesiąc, z którego można policzyć tempo |

### Wszystkie cele razem

- Suma miesięcznych kwot obejmuje cele z terminem, które nie są osiągnięte ani po terminie.
- Porównujemy ją z prognozą na następny miesiąc z `prognoza-budzetu.md` i mówimy, czy nadwyżka wystarczy.
- Prognoza na ekranie „Wydatki” przy nadwyżce podpowiada odłożenie tej sumy.
- Sumę wpłat na cele porównujemy ze stanem zwykłych kont i lokat. Gdy na cele zapisano więcej, aplikacja o tym mówi. Konta wybrane jako aktywa celu nie wchodzą do porównania, bo mają już swój cel.
- Jedno aktywo może należeć tylko do jednego otwartego celu, żeby nie liczyć go dwa razy.

### Zakończenie celu

Po wyjeździe czy zakupie rodzina kończy cel. Przestaje on wchodzić do sum i trafia na listę zakończonych z datą i kwotą z tego dnia. Można go otworzyć ponownie.

## Co widać na ekranie

1. **Nagłówek:** ile jest odłożone na otwarte cele, ile potrzeba co miesiąc i co na to prognoza.
2. **Cele:** każdy ma słoik, który napełnia się monetami, kwotę, brakującą część i ocenę tempa.
3. **Szczegóły celu:** wykres w czasie oraz historia wpłat i wypłat z możliwością poprawienia albo lista aktywów. Przy osiągniętym celu Grosik skacze na słoiku.
4. **Zakończone:** lista z datą i kwotą.

Pusty ekran podsuwa kilka nazw celów na początek.

## Przykład liczbowy

Dzisiaj jest 24 grudnia 2026.

**Wakacje:** 12 000 zł na 1 lipca 2027. Wpłaty: 2 000 zł 5 sierpnia, a potem po 600 zł 5. dnia od września do grudnia.

| | Wynik |
| --- | --- |
| Odłożone | 2 000 + 4 × 600 = **4 400 zł** |
| Brakuje | **7 600 zł** |
| Pełne miesiące do terminu | 6 (do 24 czerwca) |
| Potrzeba miesięcznie | 7 600 / 6 = 1 266,67, czyli **1 267 zł** |
| Tempo z września, października i listopada | **600 zł** |
| Koniec w tym tempie | 7 600 / 600 = 12,67, czyli 13 miesięcy: **24 stycznia 2028**, za wolno |

Gdyby od września wpływało po 1 300 zł, odłożone byłoby 7 200 zł, a brakujące 4 800 zł zebrałoby się w 4 miesiące, do 24 kwietnia 2027.

**100 000 zł na IKE** do 1 stycznia 2030. 200 jednostek kupionych 1 marca za 40 000 zł i 30 jednostek 10 września za 6 600 zł. Cena 31 maja: 210 zł, 30 listopada: 225 zł, 20 grudnia: 230 zł.

| | Wynik |
| --- | --- |
| Jest | 230 × 230 = **52 900 zł** |
| Brakuje | **47 100 zł** |
| Potrzeba miesięcznie | 47 100 / 36 = 1 308,33, czyli **1 309 zł** |
| Tempo od końca maja do końca listopada | (51 750 − 42 000) / 6 = **1 625 zł** |
| Koniec w tym tempie | 29 miesięcy: **24 maja 2029**, zdążycie |

**Razem:** co miesiąc potrzeba 1 267 + 1 309 = **2 576 zł**.

## Przypadki brzegowe

- Wypłata nie może być większa niż to, co jest odłożone.
- Termin 28 lutego liczony od 31 stycznia to jeden pełny miesiąc.
- Usunięte aktywo przestaje się liczyć do celu. Gdy nie zostało żadne, aplikacja prosi o wybranie nowego.
- Dwie osoby mogą wpłacić na ten sam cel na różnych komputerach. Obie wpłaty zostają.
- Usunięcie celu usuwa też jego wpłaty.

## Zapis danych

Dochodzą dwa rodzaje wpisów: `goal` i `goalEntry`. Stare dane otwierają się bez zmian. Komputer ze starszą wersją aplikacji nie zna tych wpisów, więc pokaże, że nie może odczytać części plików, a po aktualizacji wczyta je w całości.

## Czego nie robimy

Celów typu „spłacić kredyt do daty” (od tego jest kalkulator nadpłaty), stałych zleceń, automatycznego dzielenia nadwyżki między cele, priorytetów i doliczania odsetek ani inflacji.
