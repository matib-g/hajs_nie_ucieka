# Założenia aplikacji

Stan na 23 grudnia 2026. Dokument rozdziela to, co napisał Mati, od tego, co dodał Claude.

## 1. Co napisał Mati

Cytat z wiadomości z 23 grudnia 2026:

> chcę stworzyć aplikację open-source do monitorowania rodzinnego budżetu. Ma to być projekt do mojego portfolio, pokazujący, jak dobrze potrafię pracować z Claude Code. Póki co chcę żeby aplikacja działała w pełni lokalnie z możliwością przechowywania danych lokalnie na komputerze lub w google drive (dla współdzielenia w obrębie rodziny). Chcę, żeby aplikacja miała następujące funkcjonalności:
>
> * posiadane aktywa i pasywa wraz z ich wartością oraz zmianą wartości do dnia dzisiejszego (z ładnym wykresem) - tutaj powinny być również IKE, IKZE, OKI wraz z uwaględnieniem ich optymalizacji podatkowych,
> * posiadane kredyty, leasingi i inne zobowiązania z możliwością ustawienia jakieś określonej nadpłaty i pokazaniem jak to wpływa na finanse,
> * budżet domowy oparty na miesięcznych wydatkach, z prognozami na bazie wcześniejszych okresów,
> * możliwość przeprowadzenia symulacji: "mam X PLN, co się stanie jak włożę je w różne aktywa (wybrane), np nadpłata kredytu vs IKE ETF vs kupienie złota,
> * możliwość ustawienia celów finansowych,
>
> oraz wszystkie inne funkcjonalności, które wymyślisz i uznasz za sensowne. Aplikacja powinna być bardzo przejrzysta i jednocześnie ładna i prosta w obsłudze.

## 2. Jak Claude to rozumie

To interpretacje, nie słowa Matiego.

- „W pełni lokalnie”: bez własnego serwera i bez konta w aplikacji. Google Drive jest opcjonalnym miejscem na dane.
- „Póki co”: wersja z serwerem jest możliwa później, ale nie projektujemy pod nią na zapas.
- „Zmiana wartości do dnia dzisiejszego”: historia wycen każdego składnika oraz wykres wartości majątku netto.
- „Optymalizacje podatkowe”: aplikacja liczy skutki podatkowe każdego konta i pokazuje niewykorzystane limity. Nie udziela porad.
- „Wpływ nadpłaty”: porównanie harmonogramu z nadpłatą i bez niej, czyli odsetki, data spłaty i wysokość raty.

## 3. Propozycje Claude

Żadna z nich nie jest jeszcze zaakceptowana.

| Propozycja | Po co |
| --- | --- |
| Import wyciągów bankowych z CSV | Ręczne wpisywanie wydatków szybko zniechęca |
| Reguły kategoryzacji i wydatki cykliczne | Mniej pracy co miesiąc i lepsze prognozy |
| Wartości nominalne i realne, po inflacji | Wieloletnie symulacje bez inflacji wprowadzają w błąd |
| Scenariusze ostrożny, bazowy i optymistyczny | Jedna liczba udaje pewność, której nie ma |
| Widoczne założenia każdej symulacji | Użytkownik może je sprawdzić i zmienić |
| Poduszka finansowa w miesiącach wydatków | Prosty wskaźnik bezpieczeństwa |
| Pozostały limit IKE, IKZE i zwolnienia OKI w danym roku | Podpowiada, co można jeszcze wykorzystać |
| Szyfrowanie pliku danych hasłem | Dane finansowe trafią na współdzielony dysk |
| Eksport danych i kopia zapasowa | Użytkownik nie jest uwiązany do aplikacji |
| Tryb demo ze zmyśloną rodziną | Rekruter zobaczy działającą aplikację bez wpisywania danych |

## 4. Otwarte decyzje

1. **Forma aplikacji:** desktopowa czy uruchamiana lokalnie w przeglądarce, i na jakich systemach.
2. **Współdzielenie:** czy kilka osób edytuje dane jednocześnie. Zwykły plik bazy na Google Drive grozi konfliktami i utratą zmian.
3. **Prywatność w rodzinie:** czy wszyscy widzą wszystko.
4. **Wyceny:** ręczne czy pobierane z internetu. Pobieranie wymaga wyjątku od pracy w pełni lokalnej.
5. **Waluty:** tylko PLN czy także aktywa w walutach obcych.
6. **Zakres pierwszej wersji:** od której funkcji zacząć.
7. **Język interfejsu, kodu i README:** polski, angielski czy oba.
8. **Licencja open source.**
