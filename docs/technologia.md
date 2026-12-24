# Technologia

**Status:** Mati wybrał Electron i TypeScript 23 grudnia 2026. Pozostałe punkty to propozycje Claude.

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
| ETF-y i akcje | Na razie wpis ręczny; źródło do wyboru po próbie na prawdziwych tickerach | [Stooq wymaga klucza i ma limit dzienny](https://github.com/api-evangelist/stooq). [Podobny projekt](https://github.com/kacperpaluch/portfolio-tracker) używa Yahoo Finance bez klucza oraz EODHD i Alpha Vantage z kluczem |
| Obligacje skarbowe | Obliczenia z warunków emisji | Oprocentowanie serii wpisuje użytkownik |
| Konta, nieruchomości, samochody | Wpis ręczny | Aplikacja może przypominać o aktualizacji |

Źródło notowań ma być wymienne. Gdy zawiedzie, aplikacja pokazuje ostatnią znaną cenę z datą. Przed wyborem trzeba sprawdzić regulamin dostawcy, bo projekt jest publiczny.

## Koszt wydania

Bez podpisu macOS ostrzega przed aplikacją pobraną z internetu. Konto deweloperskie Apple, potrzebne do pełnego podpisu, [kosztuje 99 USD rocznie](https://v2.tauri.app/distribute/sign/macos/). Na początku można go nie kupować i budować aplikację na własnym komputerze.
