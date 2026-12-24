# Specyfikacja: przenoszenie portfela

**Status:** Mati poprosił 24 grudnia 2026 o „możliwość migracji danych z dysku lokalnego na google drive i odwrotnie” (cytat w `docs/zalozenia.md`). Szczegóły poniżej zaproponował Claude.

## Cel

Rodzina zaczyna z portfelem na jednym komputerze i przenosi go na Dysk Google, gdy chce z niego korzystać razem. Może też wrócić do pracy na jednym komputerze. Żaden wpis przy tym nie ginie.

Dysk Google to dla aplikacji zwykły folder na komputerze, który synchronizuje program Google. Aplikacja nie loguje się do Google.

## Jak to działa

1. W Ustawieniach, w karcie „Dane”, jest przycisk „Przenieś portfel”. Użytkownik wybiera „Na Dysk Google” albo „Na ten komputer”, a potem folder w oknie systemowym.
2. Aplikacja kopiuje wszystkie pliki portfela, czyta je z nowego miejsca i sprawdza, czy są tam wszystkie wpisy.
3. Dopiero po udanym sprawdzeniu ten komputer przełącza się na nowy folder. Gdy coś się nie uda, zostaje przy starym.
4. Stare pliki zostają. Aplikacja ich nie usuwa, bo w Dysku Google mogą z nich korzystać inne komputery.

Hasło i klucz odzyskiwania się nie zmieniają, bo `vault.json` jest kopiowany bez zmian.

Portfel bez hasła (`dostep-i-samouczek.md`) po przeniesieniu nadal go nie ma. Przy opcji „Na Dysk Google” aplikacja ostrzega, że odczyta go każdy, kto ma dostęp do folderu lub konta, i radzi najpierw ustalić hasło. Tak samo ostrzega, gdy wpisy dołączyły do portfela bez hasła w nowym folderze.

### Wybrany folder

| Co jest w folderze | Co robi aplikacja |
| --- | --- |
| Nic | Zapisuje portfel w tym folderze |
| Inne pliki, na przykład cały „Mój dysk” | Tworzy w nim folder „Hajs nie ucieka” |
| Ten sam portfel | Łączy wpisy z obu miejsc. Zostają hasło i klucz odzyskiwania z nowego folderu |
| Inny portfel | Odmawia i prosi o inny folder |
| Część plików po przerwanym przenoszeniu | Kończy przenoszenie |
| Obecny folder portfela albo folder w jego środku | Odmawia i prosi o inny folder |

Ten sam portfel poznajemy po kluczu danych: aplikacja potrafi odczytać pliki z tamtego folderu swoim kluczem albo `vault.json` jest identyczny.

## Inne komputery

Każdy komputer sam pamięta, z którego folderu korzysta, więc przeniesienie na jednym nie przełącza pozostałych. Komputer, który się przenosi, zostawia w starym folderze zaszyfrowaną informację, a pozostałe pokazują ją po otwarciu portfela.

| Kierunek | Co widzą pozostałe komputery w starym folderze | Co mogą zrobić |
| --- | --- | --- |
| Do innego folderu w Dysku Google | Kto, kiedy i do jakiego folderu przeniósł portfel | Użyć „Przenieś portfel” i wskazać nowy folder. Wpisy dodane w międzyczasie dołączą do nowego miejsca |
| Na jeden komputer | Kto i kiedy przestał się dzielić wpisami | Pracować dalej w starym folderze |

- Gdy ktoś otworzy stary folder na komputerze, z którego portfel przeniesiono, zobaczy ostrzeżenie, że wpisy stąd nie trafią do nowego miejsca. Może wskazać nowy folder albo zostać.
- Powrót na Dysk Google łączy wpisy z obu miejsc. Jeśli w międzyczasie dwa komputery zmieniły tę samą pozycję, aplikacja pyta jak zwykle, którą wersję zachować.
- Komputer, który wrócił do starego folderu, usuwa swoją informację o przeniesieniu.

## Przykład

1. Mac ma na dysku portfel z Anną i przenosi go na Dysk Google. Laptop otwiera ten folder tym samym hasłem i dodaje Piotra. Oba komputery widzą Annę i Piotra.
2. Mac przenosi portfel z powrotem na swój dysk i dodaje Zosię. Laptop widzi, że Mac się przeniósł, i dodaje Olę. Mac ma Annę, Piotra i Zosię, a laptop Annę, Piotra i Olę.
3. Mac wraca na Dysk Google. Oba komputery widzą wszystkie cztery osoby, a informacja o przeniesieniu znika.

## Przypadki brzegowe

- Pliku, którego Dysk Google jeszcze nie pobrał, nie da się skopiować. Przenoszenie się wtedy nie udaje, a portfel zostaje w starym miejscu.
- Uszkodzony plik jest kopiowany bez zmian i dalej widać go na liście plików nie do odczytania.
- Starsza wersja aplikacji otworzy przeniesiony portfel, tylko nie pokaże informacji o przeniesieniu.
- Zaraz po przeniesieniu na Dysk Google pliki muszą się jeszcze wysłać. Aplikacja prosi, żeby poczekać z otwarciem portfela na innym komputerze.
- Tryb demo niczego nie zapisuje, więc nie ma czego przenosić.

## Czego nie robimy

Usuwanie starych plików, automatyczne przełączanie innych komputerów, łączenie dwóch różnych portfeli, logowanie do Google.
