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
- Pierwsza wersja: program na macOS (Windows doszedł później) z majątkiem, kredytami z nadpłatą, wydatkami przeszłymi i planowanymi oraz stałymi dochodami i podatkiem. Każdą pozycję można otworzyć i zobaczyć jej historię oraz transakcje. Kolejne funkcje doszły później i mają własne specyfikacje.
- Na dole aplikacji jest informacja, że stworzył ją Mateusz Nowicki-Gorol.
- Interfejs jest bardzo przejrzysty, ładny i prosty w obsłudze, ale nie nudny: ma drobne smaczki, które po prostu cieszą.

## Jak pracować

- Oddzielaj wymagania Matiego od własnych pomysłów. Propozycja staje się wymaganiem dopiero po jego akceptacji; wtedy przenieś ją w `docs/zalozenia.md`.
- Repozytorium jest publiczne. Używaj wyłącznie zmyślonych danych finansowych, także w testach i na zrzutach ekranu.
- Nie wpisuj stawek ani limitów podatkowych z pamięci. Zmieniają się co rok, więc każda wartość potrzebuje roku obowiązywania i źródła.
- Interfejs aplikacji jest po polsku, a kod i README po angielsku. Z Matim rozmawiaj po polsku.

- Kwoty trzymaj w groszach jako liczby całkowite, a daty jako tekst `RRRR-MM-DD`.
- Obliczenia należą do `src/core` i nie zależą od interfejsu. Nowa zasada finansowa zaczyna się od przykładu w specyfikacji i testu.
- Format plików w `src/storage` czytają inne komputery rodziny, więc zmiana musi dalej otwierać stare dane.

## Polecenia

- `npm install`: instalacja. Electron pobiera się przy pierwszym uruchomieniu albo przez `npx install-electron --no`.
- `npm run dev`: uruchomienie aplikacji.
- `npm run typecheck`: sprawdzenie typów.
- `npm test`: testy obliczeń i zapisu. Jeden plik: `npx vitest run tests/loans.test.ts`.
- `npm run test:e2e`: testy uruchomionej aplikacji. W Linuksie bez ekranu: `xvfb-run -a npm run test:e2e`.
- `npm run dist:win`: instalator `.exe` w `dist/`, tylko na Windows. Sprawdza go zadanie `windows` w CI.
- `npm run dist:mac`: plik `.dmg` w `dist/`, tylko na macOS. `npm run dist:mac:universal` robi jeden plik na procesory Apple i Intel.
- `npm run icon`: ikona programu z rysunku Grosika w aplikacji. Uruchom po zmianie `Grosik.tsx`.

Trzymaj ten plik poniżej 200 linii.
