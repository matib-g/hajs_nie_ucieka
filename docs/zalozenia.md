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

Uwagi do pierwszego szkicu, również z 23 grudnia 2026:

> generalnie fajnie to wygląda i podoba mi się prostota tej aplikacji, ale wygląd aplikacji jest jednocześnie strasznie nudny. Brakuje mi takich smaczków, jakie są na przykład w aplikacji Claude - drobne rzeczy, które są po prostu fajne. Dodatkowo co do samej funkcjonalności to chciałbym, żeby można było wejść w każdą z pozycji i zobaczyć jak zmieniała się jej wartość w naszym portfelu, jakie transakcje na niej były itd. Dodałbym też jakąś wizualizację całego majątku z podziałem na klasy aktywów oraz ich procentowy udział w majątku. Powinny być też gdzieś uwzględnione stałe dochody (z pracy oraz innych działalności np wynajem mieszkań z opcją dodania jeszcze innych) oraz na tej podstawie wyliczany podatek dochodowy jaki zapłacimy

## 2. Decyzje z wywiadu

Mati wybrał je 23 grudnia 2026, odpowiadając na pytania Claude. Sformułowania w tabeli są skrótem, nie cytatem.

| Temat | Decyzja |
| --- | --- |
| Forma | Program na komputerze z własnym oknem. Teraz macOS, później możliwy Windows dla znajomych |
| Kto wpisuje dane | Kilka osób, rzadko w tym samym czasie |
| Współdzielenie | Jedno wspólne konto Google. Dysk Google jest widoczny jako zwykły folder, więc aplikacja nie loguje się do Google |
| Widoczność danych | Wszyscy widzą wszystko, a dane chroni wspólne hasło |
| Wyceny | Pobierane z internetu, z możliwością ręcznej zmiany |
| Pierwsza wersja | Majątek oraz kredyty z nadpłatą |
| Zobowiązania w pierwszej wersji | Hipoteka ze stałą lub okresowo stałą stopą, hipoteka ze zmienną stopą, kredyt gotówkowy i raty, leasing |
| Aktywa w pierwszej wersji | Konta i lokaty, ETF-y i akcje (także na IKE, IKZE i OKI), obligacje skarbowe, złoto, nieruchomości i samochody |
| Poza pierwszą wersją | Kryptowaluty, budżet domowy, symulacje „mam X PLN”, cele finansowe |
| Technologia | Electron i TypeScript |
| Język | Aplikacja po polsku, kod i README po angielsku |
| Licencja | MIT |
| Informacja o autorze | Na dole aplikacji widać, że stworzył ją Mateusz Nowicki-Gorol |

## 3. Jak Claude to rozumie

To interpretacje, nie słowa Matiego.

- „W pełni lokalnie”: bez własnego serwera i bez konta w aplikacji. Do internetu trafiają tylko zapytania o notowania, bez kwot i liczby jednostek.
- „Póki co”: wersja z serwerem jest możliwa później, ale nie projektujemy pod nią na zapas.
- „Zmiana wartości do dnia dzisiejszego”: historia wycen każdego składnika oraz wykres wartości majątku netto.
- „Optymalizacje podatkowe”: aplikacja liczy skutki podatkowe każdego konta i pokazuje niewykorzystane limity. Nie udziela porad.
- „Smaczki”: drobne animacje, żywy język i postać Grosika. Nigdy nie zasłaniają liczb ani nie spowalniają pracy.
- „Podział na klasy aktywów”: udziały liczymy od sumy aktywów, bez odejmowania zobowiązań.
- „Stałe dochody” i podatek: skoro uwaga dotyczyła szkicu pierwszej wersji, wchodzą do jej zakresu. Budżet z wydatkami nadal czeka.
- „Wpływ nadpłaty”: porównanie harmonogramu z nadpłatą i bez niej, czyli odsetki, data spłaty i wysokość raty.

## 4. Propozycje Claude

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
| Eksport danych i kopia zapasowa | Użytkownik nie jest uwiązany do aplikacji |
| Tryb demo ze zmyśloną rodziną | Rekruter zobaczy działającą aplikację bez wpisywania danych |

## 5. Otwarte decyzje

1. **Waluty:** czy majątek pokazywać tylko w PLN, także gdy aktywa są w walutach obcych. Propozycja: tak, z przeliczeniem po kursie NBP.
2. **Zapomniane hasło:** zaszyfrowanych danych nie da się odzyskać. Propozycja: klucz odzyskiwania do wydrukowania przy pierwszym uruchomieniu.
3. **Rodzaje dochodów:** czy w rodzinie jest działalność gospodarcza, umowa zlecenie albo umowa o dzieło. Propozycja: pierwsza wersja liczy umowę o pracę, najem prywatny i inne dochody według skali.
4. **Specyfikacja pierwszej wersji:** `docs/specs/pierwsza-wersja.md` czeka na akceptację.
