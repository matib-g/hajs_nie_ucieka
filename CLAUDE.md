# hajs_nie_ucieka

Aplikacja open source do monitorowania rodzinnego budżetu i majątku. Projekt portfolio, który ma pokazać dobrą pracę z Claude Code, więc historia zmian i dokumentacja są częścią efektu.

**Etap:** budowa pierwszej wersji. 23 grudnia 2026 Mati zaakceptował wygląd szkicu i pozwolił zacząć kod.

## Gdzie szukać informacji

- `docs/zalozenia.md`: słowa Matiego, decyzje z wywiadu, interpretacje, propozycje Claude i otwarte decyzje. Przeczytaj przed planowaniem funkcji.
- `docs/zasady-podatkowe.md`: IKE, IKZE, OKI i podatek dochodowy ze źródłami. Przeczytaj przed pracą nad podatkami lub symulacjami.
- `docs/technologia.md`: Electron i TypeScript oraz propozycje zapisu danych i źródeł notowań.
- `docs/specs/`: specyfikacje. Buduj funkcje według nich, a przykłady liczbowe zamieniaj na testy.

## Wymagania od Matiego

- Aplikacja działa w pełni lokalnie. Dane leżą na komputerze albo na Google Drive, żeby rodzina mogła je współdzielić.
- Funkcje: aktywa i pasywa z historią wartości (także IKE, IKZE, OKI), zobowiązania z nadpłatami, stałe dochody z podatkiem dochodowym, budżet miesięczny z prognozami, symulacje „mam X PLN”, cele finansowe.
- Pierwsza wersja: program na macOS (później Windows) z majątkiem, kredytami z nadpłatą, wydatkami przeszłymi i planowanymi oraz stałymi dochodami i podatkiem. Działalność gospodarcza na późniejszym etapie. Każdą pozycję można otworzyć i zobaczyć jej historię oraz transakcje. Reszta funkcji czeka na kolejne wersje.
- Na dole aplikacji jest informacja, że stworzył ją Mateusz Nowicki-Gorol.
- Interfejs jest bardzo przejrzysty, ładny i prosty w obsłudze, ale nie nudny: ma drobne smaczki, które po prostu cieszą.

## Jak pracować

- Oddzielaj wymagania Matiego od własnych pomysłów. Propozycja staje się wymaganiem dopiero po jego akceptacji; wtedy przenieś ją w `docs/zalozenia.md`.
- Repozytorium jest publiczne. Używaj wyłącznie zmyślonych danych finansowych, także w testach i na zrzutach ekranu.
- Nie wpisuj stawek ani limitów podatkowych z pamięci. Zmieniają się co rok, więc każda wartość potrzebuje roku obowiązywania i źródła.
- Interfejs aplikacji jest po polsku, a kod i README po angielsku. Z Matim rozmawiaj po polsku.

Gdy powstanie kod, dopisz tu polecenia instalacji, testów i sprawdzania typów. Trzymaj ten plik poniżej 200 linii.
