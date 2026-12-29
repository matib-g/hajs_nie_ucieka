# Założenia aplikacji

Stan na 29 grudnia 2026. Dokument rozdziela to, co napisał Mati, od tego, co dodał Claude.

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

Odpowiedź na drugi szkic, również z 23 grudnia 2026:

> Teraz wygląd aplikacji jest świetny! podoba mi się jak to zrobiłeś. Jeśli chodzi o działalność gospodarczą to będzie taka opcja potrzebna, ale możemy ją dodać na późniejszym etapie, narazie umowa o pracę wystarczy. Przydała by się jeszcze sekcja w wydatkami, zawierająca przeszłe wydatki oraz możliwość planowania wydatków (jednorazowych i cyklicznych). Po tych zmianach możesz zacząć budować aplikację.

Po przetestowaniu pierwszej wersji, 24 grudnia 2026:

> potestowałem aplikację i bardzo mi się podoba. Przyszło mi do głowy, że przydałaby się taka funkcjonalność, że na podstawie dochodów oraz planowanych i prognozowanych wydatków powinna pojawiać się prognozowana kwota nadwyżki (lub, że braknie budżetu) poto, żeby albo te pieniądze gdzieś zainwestować, albo obniżyć planowane wydatki lub dołożyć pieniędzy do budżetu na dany miesiac z oszczędności.

Pomysły na łatwiejszy start i dostęp, również z 24 grudnia 2026 (fragment wiadomości):

> * kod do odzyskiwania konta powinien być możliwy do wydrukowania zawsze, gdy użytkownik jest zalogowany w aplikacji - po dłuższym czasie może się zgubić
> * powinna być opcja używania aplikacji bez logowania - jeśli użytkownik tak wybierze na początku
> * przy pierwszym otwarciu powinien wyświetlać się prostu i krótki samouczek, jak koszystać z aplikacji z informacjami, że dane nigdzie nie są wysyłane itd oraz że kod do odzyskiwania konta można wydrukować z aplikacji zawsze po zalogowaniu oraz inne niezbędne informacje

Z kolejnej listy uwag, 24 grudnia 2026:

> możliwość migracji danych z dysku lokalnego na google drive i odwrotnie

Uwagi po pierwszym wydaniu, 24 grudnia 2026:

> * w zakładce "Majątek" jest grosik a przy nim dymek "Spokojnie, nigdzie nie uciekam." jak się kliknie w grosika to ucieka i po chwili wraca. Dymek powinien pojawać się dopiero jak grosik wraca.
> * w zakładce symulacja od razu widzimy je wyniki. Przycisk "puść wyścig" jest super, tylko wynik wyścigu znamy już wcześniej - powinien być nieznany i dopiero po uruchomieni powinniśmy znać wyniki.
>
> Dodatkowo chciałbym mieć możliwość dodawania konkretnych akcji, nie tylko etf-ów. Czy to już jest możliwe, czy trzeba coś dodać do aplikacji?

Po przetestowaniu wydania z ikoną, 24 grudnia 2026:

> jest super. Chciałbym mieć do niej jeszcze taki samouczek prowadzący za rękę co robić krok po kroku, żeby dodać do niej wszystkie pozycje ze swojego portfela (dla osoby która pierwszy raz ją uruchamia), żeby w komfortowy sposób mogła zacząć z niej korzystać. Myślę, że moglibyśmy wykorzystać o tego Grosika, który będzie prowadził za rękę przez kolejne kroki

Po pierwszych testach aplikacji, 29 grudnia 2026 (fragment wiadomości):

> 1. Nie jest jasne czy mam podać tylko kwotę na koncie czy także na wszystkich powiązanych produktach. A jeśli na produktach - warto dodać pole "bank"
> 2. Brakuje mi w majątku jakiegoś podziału na lokata/akcja/etf/obligacje/konto_oszczędnościowe.
> 3. Brakuje możliwości wpisania kont walutowych (obcych walut, które by się automatycznie przeliczały na złotówki.
>
> 5. Brakuje mi innych kruszców i tego typu aktywów poza złotem.
> 6. Brakuje możliwości dodania aktywa w kategorii "inne" np. zegarki, dzieła sztuki itp

## 2. Decyzje z wywiadu

Mati podjął je 23 i 24 grudnia 2026, odpowiadając na pytania Claude i oceniając szkic. Sformułowania w tabeli są skrótem, nie cytatem.

| Temat | Decyzja |
| --- | --- |
| Forma | Program na komputerze z własnym oknem. Najpierw macOS, a 24 grudnia Mati zgodził się też na Windows dla znajomych |
| Kto wpisuje dane | Kilka osób, rzadko w tym samym czasie |
| Współdzielenie | Jedno wspólne konto Google. Dysk Google jest widoczny jako zwykły folder, więc aplikacja nie loguje się do Google |
| Widoczność danych | Wszyscy widzą wszystko, a dane chroni wspólne hasło. Na początku można wybrać portfel bez hasła |
| Zapomniane hasło | Klucz odzyskiwania do wydrukowania, zawsze po zalogowaniu. Kto ma klucz i pliki, otworzy dane bez hasła |
| Pierwsze otwarcie | Krótki samouczek: jak zacząć, gdzie są dane i jak wydrukować klucz (`docs/specs/dostep-i-samouczek.md`) |
| Pierwsze wpisywanie | Grosik prowadzi krok po kroku przez dodanie wszystkich pozycji (`docs/specs/przewodnik.md`). Kroki i zasady zaproponował Claude |
| Wyceny | Pobierane z internetu, z możliwością ręcznej zmiany |
| Ceny ETF-ów i akcji | Do wyboru: ręcznie, Yahoo Finance albo EODHD z darmowym kluczem. Konto EODHD jest opcjonalne (`docs/specs/notowania.md`) |
| Pierwsza wersja | Majątek, kredyty z nadpłatą, stałe dochody z podatkiem oraz wydatki przeszłe i planowane |
| Dochody w pierwszej wersji | Umowa o pracę; w szkicu jest też najem i inne dochody. Działalność gospodarcza na późniejszym etapie |
| Działalność gospodarcza | Skala, podatek liniowy i ryczałt razem ze składkami (`docs/specs/dzialalnosc-gospodarcza.md`). Mati zgodził się na nią 24 grudnia razem z resztą listy kolejnych prac: „tak, zajmij się wszystkimi rzeczami, które wymieniłeś w takiej kolejności, jaką uznasz za najlepszą”. Szczegóły zaproponował Claude |
| Ulgi w podatku | Na dzieci, zerowy PIT, termomodernizacja, darowizny, rehabilitacja i internet (`docs/specs/ulgi-podatkowe.md`). Mati zgodził się na nie 24 grudnia tą samą odpowiedzią co na działalność gospodarczą. Wybór ulg zaproponował Claude |
| Zobowiązania w pierwszej wersji | Hipoteka ze stałą lub okresowo stałą stopą, hipoteka ze zmienną stopą, kredyt gotówkowy i raty, leasing |
| Aktywa w pierwszej wersji | Konta i lokaty, ETF-y i akcje (także na IKE, IKZE i OKI), obligacje skarbowe, złoto, nieruchomości i samochody |
| Rodzaje aktywów | Podział na konta, lokaty, ETF-y i akcje, konta walutowe przeliczane na złotówki, inne kruszce i kategoria „inne” (`docs/specs/rodzaje-aktywow.md`). Mati poprosił o nie 29 grudnia |
| Poza pierwszą wersją | Kryptowaluty, działalność gospodarcza, limity budżetu |
| Kolejność po pierwszej wersji | Prognoza nadwyżki (`docs/specs/prognoza-budzetu.md`), symulacja „mam X PLN” (`docs/specs/symulacja.md`), cele finansowe (`docs/specs/cele-finansowe.md`), import z banku (`docs/specs/import-z-banku.md`). Mati potwierdził ją 24 grudnia |
| Limity wydatków | Miesięczne limity na kategorie (`docs/specs/limity-wydatkow.md`). Mati zgodził się na nie 24 grudnia razem z resztą listy kolejnych prac: „tak, zajmij się wszystkimi rzeczami, które wymieniłeś w takiej kolejności, jaką uznasz za najlepszą”. Szczegóły zaproponował Claude |
| Banki w imporcie | „uwzględnij wszystkie popularne duże banki w polsce” |
| Technologia | Electron i TypeScript |
| Uruchamianie | Z ikony, bez terminala, tak żeby poradziła sobie osoba nietechniczna. Ikoną jest Grosik z aplikacji |
| Wydania | Darmowe, na GitHubie, bez konta Apple i bez płatnych certyfikatów. Instrukcja dla rodziny: `docs/instalacja.md` |
| Język | Aplikacja po polsku, kod i README po angielsku |
| Licencja | MIT |
| Współtwórcy | Repozytorium jest otwarte dla innych. 26 grudnia Mati zgodził się na zasady dla współtwórców: każdy może zmieniać aplikację u siebie, a do repozytorium trafia tylko to, co Mati zatwierdzi. Zadania dla chętnych mają wymagać tego, czego AI samo nie ma, a zasady i pytania nie mogą odstraszać. Szczegóły w `CONTRIBUTING.md` i `SECURITY.md` zaproponował Claude |
| Informacja o autorze | Na dole aplikacji widać, że stworzył ją Mateusz Nowicki-Gorol. Imię i nazwisko to link do jego profilu na LinkedInie |

## 3. Jak Claude to rozumie

To interpretacje, nie słowa Matiego.

- „W pełni lokalnie”: bez własnego serwera i bez konta w aplikacji. Do internetu trafiają tylko zapytania o notowania, bez kwot i liczby jednostek.
- „Bez logowania”: aplikacja otwiera portfel sama, a dane nie są chronione. Aplikacja mówi to przed wyborem.
- „Dane nigdzie nie są wysyłane”: aplikacja ich nie wysyła. Folder Dysku Google synchronizuje program Google, więc samouczek o tym wspomina.
- „Póki co”: wersja z serwerem jest możliwa później, ale nie projektujemy pod nią na zapas.
- „Zmiana wartości do dnia dzisiejszego”: historia wycen każdego składnika oraz wykres wartości majątku netto.
- „Optymalizacje podatkowe”: aplikacja liczy skutki podatkowe każdego konta i pokazuje niewykorzystane limity. Nie udziela porad.
- „Smaczki”: drobne animacje, żywy język i postać Grosika. Nigdy nie zasłaniają liczb ani nie spowalniają pracy.
- „Podział na klasy aktywów”: udziały liczymy od sumy aktywów, bez odejmowania zobowiązań.
- „Stałe dochody” i podatek: skoro uwaga dotyczyła szkicu pierwszej wersji, wchodzą do jej zakresu.
- „Sekcja z wydatkami”: historia i plan wydatków. Limity na kategorie doszły później.
- „Prognozowana kwota nadwyżki”: dochód na rękę minus wydatki zapłacone, zaplanowane i typowe codzienne wydatki z wcześniejszych miesięcy. Aplikacja podpowiada możliwości, a decyzję podejmuje rodzina.
- „Mam X PLN, co się stanie”: ile zostanie po wybranym czasie z każdej możliwości osobno, po podatkach i kosztach. Kwoty nie dzielimy między możliwości.
- „Ustawienie celów finansowych”: kwota, opcjonalny termin i postęp. Cel liczy zapisane przy nim wpłaty albo wartość wybranych aktywów. Wpłata na cel nie przelewa pieniędzy i nie zmienia majątku.
- „Wszystkie pozycje ze swojego portfela”: majątek i zobowiązania, a oprócz nich osoby, dochody i stałe rachunki, bo bez nich nie działają podatek i prognoza.
- „Kwota na koncie czy na wszystkich produktach”: każdy produkt to osobna pozycja z własną kwotą i opcjonalną nazwą banku.
- „Inne kruszce i tego typu aktywa”: srebro, platyna i pallad. Kamienie szlachetne i biżuteria pasują do kategorii „inne”.
- „Migracja danych”: aplikacja kopiuje portfel do wybranego folderu, sprawdza kopię i dopiero wtedy się przełącza. Starych plików nie usuwa, a pozostałe komputery dostają informację (`docs/specs/przenoszenie-danych.md`).
- „Wszystkie popularne duże banki”: PKO BP, Pekao, Erste (dawny Santander), ING, mBank, Millennium, Alior, BNP Paribas, Credit Agricole, VeloBank i Revolut. Aplikacja rozpoznaje kolumny po nazwach, więc nie jest ograniczona do tej listy.
- „Wpływ nadpłaty”: porównanie harmonogramu z nadpłatą i bez niej, czyli odsetki, data spłaty i wysokość raty.

## 4. Propozycje Claude

Żadna z nich nie jest jeszcze zaakceptowana.

| Propozycja | Po co |
| --- | --- |
| Raty z zobowiązań same trafiają do wydatków | Nie trzeba wpisywać ich dwa razy |
| Własne reguły kategoryzacji wydatków | Mniej pracy co miesiąc i lepsze prognozy. Import już zapamiętuje kategorię sklepu, do oceny |
| Wartości nominalne i realne, po inflacji | Wieloletnie symulacje bez inflacji wprowadzają w błąd. Są już w symulacji, do oceny |
| Próg opłacalności zamiast scenariuszy | Mówi, jak szybko ETF musi rosnąć, żeby dogonić nadpłatę, i nie udaje pewności. Jest już w symulacji, do oceny |
| Widoczne założenia każdej symulacji | Użytkownik może je sprawdzić i zmienić. Są już w symulacji, do oceny |
| Poduszka finansowa w miesiącach wydatków | Prosty wskaźnik bezpieczeństwa |
| Pozostały limit IKE, IKZE i zwolnienia OKI w danym roku | Podpowiada, co można jeszcze wykorzystać |
| Eksport danych i kopia zapasowa | Użytkownik nie jest uwiązany do aplikacji |
| Tryb demo ze zmyśloną rodziną | Rekruter zobaczy działającą aplikację bez wpisywania danych |

## 5. Otwarte decyzje

Obecnie nie ma żadnej. Pytanie o waluty rozstrzygnęła prośba z 29 grudnia: konta w obcych walutach przeliczają się na złotówki.
