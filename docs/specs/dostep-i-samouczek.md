# Specyfikacja: klucz odzyskiwania, portfel bez hasła i samouczek

**Status:** Mati poprosił o te trzy rzeczy 24 grudnia 2026. Jego słowa są w `docs/zalozenia.md`. Szczegóły zasad zaproponował Claude.

## Cel

Nowa osoba otwiera program, w minutę dowiaduje się, jak działa i gdzie są dane, i sama decyduje, czy chce hasło. Kto wybrał hasło, w każdej chwili drukuje klucz odzyskiwania na nowo.

## Klucz odzyskiwania

- Po zalogowaniu przycisk „Wydrukuj klucz odzyskiwania” w Ustawieniach pokazuje ten sam klucz, który już leży na kartce. Hasła nie trzeba wpisywać drugi raz.
- Żeby było to możliwe, klucz leży w `vault.json` zaszyfrowany kluczem danych. Kto umie go odczytać, i tak czyta już wszystkie dane.
- Otwarta aplikacja bez opieki pozwala więc obcej osobie wydrukować klucz. Od tego jest przycisk „Zablokuj”.
- Portfel z wcześniejszej wersji aplikacji nie zna swojego klucza. Aplikacja mówi to wprost i proponuje nowy klucz. Kartka ze starym kluczem działa do tego momentu.
- Odzyskanie dostępu kluczem z kartki zapisuje go w portfelu, więc potem też można go wydrukować.
- Przed pokazaniem aplikacja sprawdza, czy klucz naprawdę otwiera portfel. Gdy nie, zachowuje się tak, jakby go nie znała.
- Nowy klucz nadal wymaga hasła, bo unieważnia poprzedni.

## Portfel bez hasła

- Wybór jest przy tworzeniu portfela: „Z hasłem” (domyślnie) albo „Bez hasła”.
- Portfel bez hasła otwiera się sam po uruchomieniu aplikacji, także na innych komputerach, które używają tego samego folderu.
- Klucz danych leży wtedy w `vault.json` wprost, więc szyfrowanie przed nikim nie chroni. Aplikacja mówi przed wyborem i w Ustawieniach, że dane przeczyta każdy, kto ma dostęp do komputera lub folderu, a przy Dysku Google także do konta Google.
- Bez hasła nie ma czego odzyskiwać, więc nie ma klucza odzyskiwania.
- Hasło można ustalić później w Ustawieniach. Aplikacja tworzy wtedy klucz odzyskiwania, a inne komputery zapytają o hasło przy następnym otwarciu.
- Wcześniejsza wersja `vault.json` nadal otwiera dane bez hasła. Dysk Google [może ją trzymać 30 dni](https://support.google.com/drive/answer/2409045), dlatego aplikacja radzi usunąć ją z historii pliku.
- Gdy ktoś w międzyczasie ustalił hasło na innym komputerze, aplikacja o nie prosi i niczego nie nadpisuje.
- Z hasła nie da się zrezygnować w istniejącym portfelu. Mati chciał wyboru na początku.

Klucza danych nie trzymamy w pęku kluczy macOS. Portfel otwierałby się wtedy tylko na jednym komputerze i przepadł razem z nim, a aplikacja bez podpisu Apple mogłaby po aktualizacji prosić o hasło do komputera.

## Samouczek

Cztery krótkie kroki w oknie, które pojawia się przy pierwszym otwarciu aplikacji na danym komputerze:

1. **Cześć, jestem Grosik:** co pokazuje aplikacja i od czego zacząć. Zapowiada przewodnik, który po utworzeniu portfela pomaga wszystko wpisać (`przewodnik.md`).
2. **Dane zostają u Was:** nie ma konta ani serwera. Aplikacja łączy się tylko z NBP po kursy i cenę złota oraz, gdy ktoś to włączy, z Yahoo albo EODHD po ceny ETF-ów i akcji (`notowania.md`). Nie wysyła kwot ani liczby jednostek. Dane w folderze Dysku Google przesyła do Google program Dysku, a nie aplikacja.
3. **Hasło i klucz:** hasła nikt nie przypomni, klucz odzyskiwania można wydrukować zawsze po zalogowaniu, a bez hasła dane nie są chronione.
4. **Dobrze wiedzieć:** ceny ETF-ów i akcji wpisuje się ręcznie albo włącza ich pobieranie, podatki i prognozy są szacunkiem, a demo pozwala poćwiczyć na zmyślonej rodzinie.

Samouczek można pominąć na każdym kroku i otworzyć ponownie w Ustawieniach. To, że był pokazany, zapamiętuje tylko ten komputer. Kto zaktualizował aplikację, też zobaczy go raz.

## Format danych

`vault.json` ma jedną z dwóch postaci. Pliki ze zmianami są w obu takie same.

| Pole | Z hasłem | Bez hasła |
| --- | --- | --- |
| `kdf`, `key` | Klucz danych zaszyfrowany hasłem | – |
| `recovery` | Klucz danych zaszyfrowany kluczem odzyskiwania | – |
| `recoveryCopy` | Klucz odzyskiwania zaszyfrowany kluczem danych. Brak w starszych portfelach | – |
| `unprotectedKey` | – | Klucz danych wprost |

Starsza wersja aplikacji otwiera portfel z hasłem jak dotąd. Portfel bez hasła wymaga aktualizacji na każdym komputerze: starsza wersja zgłosi błędnie, że plik jest uszkodzony.

## Kiedy funkcja jest gotowa

- Testy zapisu: klucz po ponownym otwarciu jest ten sam, starszy portfel nie udaje, że go zna, portfel bez hasła otwiera się bez pytania, ustalenie hasła zachowuje dane i działa dla otwartych już komputerów.
- Test całej aplikacji przechodzi przez samouczek, tworzy portfel bez hasła, uruchamia aplikację ponownie i ustala hasło.
