# Technologia

**Status:** Mati wybrał Electron i TypeScript 23 grudnia 2026. Mati wybrał też źródła cen ETF-ów i akcji. Pozostałe punkty to propozycje Claude.

## Aplikacja

**Electron i TypeScript**, a interfejs w React. Obliczenia finansowe (`src/core`) nie zależą od interfejsu, a zapis danych (`src/storage`) nie zależy od Electrona.

| | Electron | Tauri 2 |
| --- | --- | --- |
| Język | TypeScript w całej aplikacji | TypeScript i Rust |
| Wygląd na macOS i Windows | Ten sam silnik wszędzie | Silnik systemowy, możliwe różnice |
| Testy całej aplikacji | Playwright uruchamia ją bezpośrednio | Na macOS tylko przez dodatek do WebdriverIO |
| Pusta aplikacja na macOS | Około 320 MB | Około 5 MB |

Większy rozmiar to cena za jeden język i prostsze testy, które Claude może uruchamiać sam. Przy kilku użytkownikach ten koszt jest mały.

Źródła: [porównanie Senific](https://senific.com/guides/tauri-vs-electron/), [testy w Tauri](https://v2.tauri.app/develop/tests/webdriver/), [Playwright i Electron](https://playwright.dev/docs/api/class-electron).

## Zapis i współdzielenie danych

- Każdy komputer dopisuje zmiany do własnych, zaszyfrowanych plików w folderze Dysku Google. Nikt nie edytuje cudzego pliku.
- Aplikacja łączy zmiany ze wszystkich plików w jeden stan. Gdy dwie osoby zmienią tę samą pozycję, pyta, którą wersję zachować.
- Bez Dysku Google ten sam format działa w zwykłym folderze na komputerze.
- Komputer, który przeniósł portfel do innego folderu, zostawia w swoim katalogu `changes/<komputer>/` zaszyfrowany plik `moved.json`. Zmiany są zbiorem, więc kopie z dwóch folderów łączą się tak samo jak pliki z dwóch komputerów (`docs/specs/przenoszenie-danych.md`).
- Dane szyfruje losowy klucz (AES-256-GCM), a ten klucz chroni wspólne hasło (scrypt). Hasła nigdzie nie zapisujemy.
- Drugą kopię klucza danych chroni losowy, 160-bitowy klucz odzyskiwania. Nowe hasło lub nowy klucz zmienia tylko `vault.json`. Wcześniejsza kopia tego pliku, na przykład z historii Dysku Google, nadal otwiera się starym hasłem lub kluczem.
- Klucz odzyskiwania leży w `vault.json` zaszyfrowany kluczem danych, więc otwarty portfel może go wydrukować ponownie.
- Rodzina może wybrać portfel bez hasła. Klucz danych leży wtedy w `vault.json` wprost i szyfrowanie niczego nie chroni. Szczegóły są w `docs/specs/dostep-i-samouczek.md`.

## Wyceny

| Aktywa | Źródło | Uwagi |
| --- | --- | --- |
| Waluty i złoto | [API NBP](https://api.nbp.pl/) | Oficjalne; dokumentacja nie wspomina o kluczu. Do 93 dni w jednym zapytaniu |
| ETF-y i akcje | Wpis ręczny, Yahoo Finance albo [EODHD](https://eodhd.com/) z własnym darmowym kluczem | Wybór Matiego z 24 grudnia 2026. Porównanie i zasady są w `docs/specs/notowania.md` |
| Obligacje skarbowe | Obliczenia z warunków emisji | Oprocentowanie serii wpisuje użytkownik |
| Konta, nieruchomości, samochody | Wpis ręczny | Aplikacja może przypominać o aktualizacji |

Gdy źródło zawiedzie, aplikacja pokazuje ostatnią znaną cenę z datą. Klucz i pobrane ceny nie trafiają do wspólnego folderu, bo regulamin EODHD nie pozwala ich przekazywać. Każde źródło ma własny plik (`src/core/yahoo.ts`, `src/core/eodhd.ts`), więc jego zmiana nie rusza reszty aplikacji.

## Koszt wydania

Bez podpisu macOS ostrzega przed aplikacją pobraną z internetu. Konto deweloperskie Apple, potrzebne do pełnego podpisu, [kosztuje 99 USD rocznie](https://v2.tauri.app/distribute/sign/macos/).

24 grudnia 2026 Mati wybrał darmowe wydania na GitHubie zamiast konta Apple. Skutki:

- Przy pierwszym otwarciu trzeba raz zezwolić na program w Ustawieniach systemowych. Kroki opisuje `docs/instalacja.md`.
- Program nie aktualizuje się sam, bo [na macOS wymaga to podpisu](https://www.electronjs.org/docs/latest/tutorial/code-signing). Menu „Pobierz najnowszą wersję…” otwiera stronę wydania w przeglądarce, a sama aplikacja nie sprawdza, czy jest nowsza.
- Jeden plik `.dmg` działa na Macach z procesorem Apple i Intel, więc nikt nie musi wybierać. Jest za to większy.

### Windows

- Instalator `.exe` (NSIS) instaluje program dla jednego użytkownika, bez praw administratora, i robi skrót na pulpicie. CI instaluje go na Windows Server i uruchamia na nim testy całej aplikacji.
- Bez podpisu SmartScreen [ostrzega przy każdej nowej wersji](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation), a użytkownik wybiera „Uruchom mimo to”. Najtańszy podpis Microsoftu kosztuje około 10 USD miesięcznie i na początku też nie usuwa ostrzeżenia.
- [Inteligentna kontrola aplikacji](https://learn.microsoft.com/windows/apps/develop/smart-app-control/overview) w Windows 11 blokuje nieznane programy bez podpisu i nie pozwala dodać wyjątku.
- Jest tylko wersja x64. Windows 11 na procesorach ARM uruchamia takie programy przez emulację.
- Antywirus albo Dysk Google potrafi na chwilę zająć nowy plik, więc zapis na Windows ponawia zmianę nazwy przez półtorej sekundy.
