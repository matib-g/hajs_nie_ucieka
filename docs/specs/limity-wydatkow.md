# Specyfikacja: limity wydatków na kategorie

**Status:** 24 grudnia 2026 Mati zgodził się na limity na kategorie (cytat w `docs/zalozenia.md`) i nie opisał szczegółów. Zasady poniżej zaproponował Claude. Wszystkie kwoty są zmyślone.

## Cel

Rodzina ustala, ile najwyżej chce wydawać co miesiąc na jedzenie czy przyjemności. Aplikacja mówi, ile jeszcze zostało, i ostrzega, zanim limit zostanie przekroczony.

## Zasady

### Limit

- Limit to kwota na miesiąc dla jednej kategorii: Dom, Jedzenie, Transport, Przyjemności albo Inne. Każdy limit jest opcjonalny.
- Raty nie mają limitu, bo ich wysokość wynika z umowy.
- Limit obowiązuje od miesiąca, w którym go ustawiono, aż do zmiany. Wcześniejsze miesiące zachowują stare limity, więc historia się nie przekłamuje.
- Limit można ustawić od bieżącego albo późniejszego miesiąca. Zastępuje wtedy także zmiany zaplanowane na jeszcze późniejsze miesiące.
- Niewykorzystana kwota nie przechodzi na następny miesiąc.
- Limit niczego nie blokuje. Wydatek zawsze można dodać.

### Co liczy się do limitu

Wszystkie wydatki kategorii w danym miesiącu: jednorazowe, cykliczne i wczytane z banku, zapłacone i zaplanowane. Ubezpieczenie auta płacone raz w roku obciąża więc limit tego miesiąca, w którym wypada.

**Zostało = limit − zapłacone − zaplanowane.**

### Ostrzeżenia

Aplikacja pokazuje pierwszą sytuację, która pasuje:

| Sytuacja | Warunek |
| --- | --- |
| Przekroczony | Zapłacone są wyższe niż limit |
| Przekroczą go plany | Zapłacone i zaplanowane razem są wyższe niż limit |
| Może zabraknąć | Po dodaniu prognozy codziennych wydatków suma jest wyższa niż limit |
| W porządku | Pozostałe przypadki |

Prognoza codziennych wydatków to ta sama kwota, której używa `prognoza-budzetu.md`. W miesiącach, które minęły, prognozy nie ma, a niezapłacone wydatki liczą się tak jak zapłacone.

### Limit a prognoza nadwyżki

Limit nie zmienia prognozy, bo prognoza opiera się na tym, ile rodzina naprawdę wydaje. Gdy w miesiącu zabraknie pieniędzy, aplikacja podpowiada, ile da zmieszczenie się w limitach. Dla każdej kategorii jest to kwota ponad limit, ale nie większa niż prognoza codziennych wydatków, bo reszta jest już zapłacona lub zaplanowana.

### Podpowiedź kwot

Przy każdej kategorii widać typową kwotę: medianę sum z tych samych miesięcy, z których korzysta prognoza, ale razem z wydatkami cyklicznymi. Przycisk wpisuje typowe kwoty w puste pola, zaokrąglone w górę do 50 zł.

## Co widać

- Na ekranie „Wydatki” karta „Na co idzie” pokazuje dla każdej kategorii wydaną kwotę, limit, pasek i jedno zdanie o tym, ile zostało. Kreska na pasku oznacza limit, gdy suma go przekracza. Bez żadnych limitów paski porównują kategorie między sobą, tak jak wcześniej.
- Przycisk „Ustaw limity” otwiera wszystkie kategorie w jednym oknie.
- W miesiącu z niedoborem prognoza podpowiada, ile da zmieszczenie się w limitach.
- Po dodaniu wydatku aplikacja od razu mówi, ile zostało w jego kategorii.

## Przykład liczbowy

Dzisiaj jest 23 grudnia 2026. Wydatki jednorazowe są takie jak w `prognoza-budzetu.md`, a 28 grudnia przypada 89 zł za filmy i muzykę.

| Kategoria | Limit | Zapłacone | Zaplanowane | Prognoza | Zostało | Wynik |
| --- | --- | --- | --- | --- | --- | --- |
| Jedzenie | 2 600 zł | 2 140 zł | 0 zł | 390 zł | 460 zł | w porządku |
| Transport | 500 zł | 430 zł | 0 zł | 115 zł | 70 zł | może zabraknąć, o 45 zł |
| Przyjemności | 400 zł | 0 zł | 89 + 350 zł | 0 zł | −39 zł | przekroczą go plany |
| Inne | 1 000 zł | 1 200 zł | 0 zł | 0 zł | −200 zł | przekroczony |

Zmieszczenie się w limitach da **45 zł**: tylko w transporcie coś zależy jeszcze od codziennych zakupów.

Limit na jedzenie wynosi 2 600 zł od grudnia. Gdy rodzina ustawi 2 400 zł od lutego 2027, grudzień i styczeń zostają przy 2 600 zł, a luty i marzec mają 2 400 zł. Gdy potem usunie limit od stycznia, grudzień dalej ma 2 600 zł, a od stycznia limitu nie ma.

Typowe kwoty z września, października i listopada: jedzenie 2 530 zł, transport 545 zł. Przycisk wpisuje 2 550 zł i 550 zł.

## Przypadki brzegowe

- Wydatki równe limitowi go nie przekraczają.
- Bez historii wydatków nie ma podpowiedzi, a pola są puste.
- Zmiana kategorii wydatku od razu zmienia oba limity, także w minionych miesiącach.
- Dwie osoby mogą zmienić różne limity na dwóch komputerach i obie zmiany zostają. Gdy zmienią ten sam limit od tego samego miesiąca, aplikacja zapyta, którą kwotę zachować.

## Zapis danych

Dochodzi jeden rodzaj wpisu: `limit`, z kategorią, pierwszym dniem miesiąca i kwotą. Brak kwoty oznacza koniec limitu. Stare dane otwierają się bez zmian. Komputer ze starszą wersją aplikacji nie zna tych wpisów, więc pokaże, że nie może odczytać części plików, a po aktualizacji wczyta je w całości.

## Czego nie robimy

Limitów tygodniowych i rocznych, przenoszenia reszty na kolejny miesiąc, limitów dla osób, własnych kategorii i powiadomień systemowych.
