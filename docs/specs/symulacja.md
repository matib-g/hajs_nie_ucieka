# Specyfikacja: symulacja „mam X PLN”

**Status:** Mati poprosił o tę funkcję 23 grudnia 2026 i potwierdził kolejność prac 24 grudnia (cytat w `docs/zalozenia.md`). Zasady liczenia, domyślne założenia i wygląd zaproponował Claude. Wszystkie kwoty są zmyślone.

## Cel

Rodzina ma wolną kwotę i chce wiedzieć, co się z nią stanie, gdy nadpłaci kredyt, kupi ETF na IKE, złoto albo coś innego. Wpisuje kwotę, wybiera okres i możliwości, a aplikacja pokazuje, ile zostanie z każdej po podatkach i kosztach.

## Co porównujemy

| Możliwość | Jak liczymy |
| --- | --- |
| Nadpłata kredytu | Nadpłata dzisiaj, krótszy okres. Zysk to odsetki, których bank już nie naliczy |
| ETF na IKE | Bez podatku. To, co przekracza wolny limit, kupuje ten sam ETF na zwykłym koncie |
| ETF na IKZE | Zwrot podatku po roku i 10% podatku od całej wypłaty. Nadwyżka ponad limit jak przy IKE |
| ETF na OKI | Co roku podatek od wartości aktywów, bez podatku od zysku |
| ETF na zwykłym koncie | 19% podatku od zysku na końcu |
| Obligacje skarbowe | Jak dziesięcioletnie EDO: kapitalizacja co roku, 19% podatku od odsetek na końcu |
| Złoto | Koszt kupna i sprzedaży, bez podatku, bo okres jest dłuższy niż pół roku |
| Konto oszczędnościowe | Odsetki co miesiąc, od razu pomniejszone o 19% podatku |

Na początku zaznaczone są przykłady Matiego: nadpłata, ETF na IKE i złoto.

### Wspólna zasada dla wolnych pieniędzy

Nadpłacony kredyt kończy się wcześniej, a potem rodzina ma co miesiąc wolną ratę. Gdyby jej nie liczyć, nadpłata wypadałaby gorzej, niż jest naprawdę. Dlatego raty, których już nie trzeba płacić, i część kwoty ponad saldo kredytu:

1. nadpłacają pozostałe kredyty, od najdroższego, o ile ich oprocentowanie jest wyższe niż konto oszczędnościowe po podatku,
2. a gdy takich już nie ma, trafiają na konto oszczędnościowe.

Na konto oszczędnościowe trafia też zwrot podatku z IKZE.

**Wartość nadpłaty = kwota + niezapłacone odsetki od kredytów + odsetki z konta oszczędnościowego po podatku.** To dokładnie różnica majątku netto między nadpłatą a jej brakiem.

## Założenia

Nikt nie zna przyszłych cen, więc każdą wartość widać i można ją zmienić.

| Założenie | Na start | Skąd |
| --- | --- | --- |
| Wzrost ETF-u | 7% rocznie | 4% ponad inflację. Akcje w USA dały 6,6% ponad inflację rocznie w latach 1900–2025, ale to jeden z najlepszych rynków, dlatego zakładamy mniej ([UBS, za WealthBriefing](https://www.wealthbriefing.com/html/article.php/equities-have-beaten-bonds-since-1900--ubs-yearbook-)) |
| Wzrost ceny złota | 4% rocznie | Historycznie 1,3% ponad inflację, w zaokrągleniu ([UBS](https://www.ubs.com/global/en/media/display-page-ndp/en-20260303-global-investment-returns-yearbook-2026.html)) |
| Koszt kupna i sprzedaży złota | 5% | Dla monet 1 oz źródła podają od 3 do 6% ([freenance.io](https://freenance.io/zloto-i-surowce/jak-kupic-zloto-inwestycyjne-polska-2026/)) |
| Obligacje skarbowe | 5% rocznie | EDO ze stycznia 2027: 5,35% w pierwszym roku, potem inflacja + 2% ([finwire.pl](https://finwire.pl/artykuly/obligacje-skarbowe-styczen-2027-oprocentowanie)) |
| Konto oszczędnościowe | 3% rocznie | Średnia nowych depozytów w październiku 2026: 2,98% ([PAP](https://biznes.pap.pl/wiadomosci/firmy/srednie-oprocentowanie-nowo-przyjetych-depozytow-od-gosp-domowych-w-x-wynioslo-298)) |
| Inflacja | 3% rocznie | 3,1% w listopadzie 2026, w projekcji NBP 2,8% w 2028 roku ([finwire.pl](https://finwire.pl/artykuly/projekcja-nbp-listopad-2026-inflacja-2027-podwyzka-stop)) |
| ETF na OKI objęty zwolnieniem | nie | Globalny ETF nie spełnia progu 70% kwalifikowanych aktywów |

Źródła przeczytano 24 grudnia 2026 w streszczeniach wyszukiwarki, a nie na samych stronach, bo środowisko pracy ich nie otwiera.

- Zasady podatkowe pochodzą z ostatniego znanego roku i obowiązują w obliczeniach przez cały okres. Aplikacja mówi, z którego roku są.
- Limit IKE i IKZE jest sumą wolnych limitów wszystkich osób w bieżącym roku. Bez wpisanych osób to limit jednej osoby. Gdy limitów na ten rok nie znamy, IKE i IKZE nie można wybrać.
- Wpłata na IKZE trafia najpierw do osoby, która odzyska najwięcej podatku z każdej wpłaconej złotówki.
- Zwolnienie OKI pomniejsza to, co osoby już mają na OKI.
- Wykup obligacji przed upływem 10 lat kosztuje 3 zł od każdych 100 zł, ale nie więcej niż narosłe odsetki. Po 10 latach kupujemy nowe na tych samych warunkach.

## Co widać na ekranie

1. **Nagłówek:** kwota, okres od 1 do 30 lat, a po wyścigu możliwość, z której zostaje najwięcej, z wartością w dzisiejszych pieniądzach.
2. **Wyścig:** każda możliwość ma swój tor. Szara część to włożona kwota, a kolorowa to zysk. „Puść wyścig” odtwarza kolejne lata w niecałe dwie sekundy, a Grosik biegnie z prowadzącym. Tory mają stałą kolejność, żeby nie zdradzała zwycięzcy.
3. **Kiedy ryzyko się opłaca:** jak szybko ETF albo złoto muszą rosnąć, żeby dogonić najlepszą z możliwości o przewidywalnym wyniku (nadpłata, obligacje, konto).
4. **Skąd te kwoty:** zysk, zwrot podatku, podatki i koszty oraz wynik.
5. **Założenia:** wszystkie wartości z tabeli wyżej.

### Wynik dopiero na mecie

24 grudnia 2026 Mati napisał o wyścigu: „wynik wyścigu znamy już wcześniej - powinien być nieznany i dopiero po uruchomieni powinniśmy znać wyniki”. Dlatego:

- Przed wyścigiem nagłówek i tory pokazują „?”, monety stoją na starcie, a sekcji 3 i 4 nie ma. Szerokość pasków, kolejność torów ani podpowiedzi niczego nie zdradzają.
- Nagłówek oraz sekcje 3 i 4 podają wynik, gdy wyścig dobiegnie końca.
- Zmiana kwoty, okresu, możliwości, założeń albo danych, która zmienia wynik, wymaga nowego wyścigu. Powrót do wartości, których wynik już był na mecie jako ostatni, pokazuje go od razu.
- Kto ma w systemie wyłączone animacje, widzi wynik od razu po kliknięciu.

Prognoza na ekranie „Wydatki” przy nadwyżce otwiera symulację z kwotą tej nadwyżki. Kwota i założenia zostają do zamknięcia aplikacji i nie trafiają do zapisanych danych.

Symulacja pokazuje możliwości i nie jest poradą inwestycyjną.

## Przykład liczbowy

50 000 zł na 10 lat, dzisiaj jest 10 stycznia 2027. Kredyt: 400 000 zł, 300 rat, 7%, pierwsza rata 5 stycznia 2027. Na IKE i IKZE wpłaca jedna osoba, która zarabia 14 000 zł brutto miesięcznie i jeszcze nic w tym roku nie wpłaciła.

| Możliwość | Zysk | Zwrot podatku | Podatki i koszty | **Zostaje** |
| --- | --- | --- | --- | --- |
| Nadpłata kredytu | 50 483,09 zł | – | – | **100 483,09 zł** |
| ETF na IKE | 48 357,57 zł | – | 3 656,98 zł | **94 700,58 zł** |
| ETF na IKZE | 49 518,79 zł | 3 852,00 zł | 9 564,56 zł | **93 806,23 zł** |
| ETF na OKI | 46 394,13 zł | – | 5 830,75 zł | **90 563,39 zł** |
| ETF na zwykłym koncie | 48 357,57 zł | – | 9 187,94 zł | **89 169,63 zł** |
| Obligacje skarbowe | 31 444,73 zł | – | 5 974,50 zł | **75 470,23 zł** |
| Złoto | 24 012,21 zł | – | 3 700,61 zł | **70 311,60 zł** |
| Konto oszczędnościowe | 16 960,21 zł | – | 3 222,44 zł | **63 737,77 zł** |

- **IKE:** 30 099 zł mieści się w limicie i rośnie bez podatku, a 19 901 zł trafia na zwykłe konto. Przy zwrocie przed czasem zostaje 89 169,63 zł.
- **IKZE:** wpłata 12 039,60 zł zmniejsza podatek z 17 829 zł do 13 977 zł. Wypłata 23 683,72 zł po 10% podatku daje 21 315,34 zł. Przy zwrocie przed czasem cała ta kwota wchodzi do skali, podatek rośnie o 7 579 zł i zostaje 88 595,60 zł.
- **Próg opłacalności:** ETF na IKE dogoni nadpłatę, gdy będzie rósł o co najmniej 7,66% rocznie.
- **Dzisiejsze pieniądze:** 100 483,09 zł za 10 lat przy inflacji 3% jest warte tyle, co dziś 74 768,86 zł.

Inne przypadki:

| Przypadek | Zostaje |
| --- | --- |
| Nadpłata tego samego kredytu, 25 lat. Kredyt kończy się po 221 ratach, a wolne raty idą na konto | 243 854,77 zł |
| Kredyt gotówkowy 12 000 zł, 24 raty, 11%, 10 lat. 11 550,71 zł zamyka kredyt, a 38 449,29 zł trafia na konto | 65 019,81 zł |
| Ten sam kredyt gotówkowy obok kredytu 400 000 zł. Reszta i wolne raty nadpłacają drugi kredyt, 10 lat | 101 397,01 zł |
| To samo po 25 latach | 245 776,89 zł |
| 150 000 zł na OKI przez 10 lat, ETF objęty zwolnieniem | 282 957,30 zł |
| 50 000 zł w obligacjach na 5 lat, z opłatą za wcześniejszy wykup | 59 689,40 zł |

## Przypadki brzegowe

- Leasingu nie da się nadpłacić w symulacji, tak jak w kalkulatorze.
- Kredyt spłacony nie pojawia się na liście. Kredyt, którego pierwsza rata dopiero nadejdzie, nadpłacamy razem z tą ratą.
- Spadek ceny ETF-u jest dozwolony. Strata nie tworzy podatku.
- Gdy limit IKE jest wykorzystany, całość trafia na zwykłe konto i aplikacja to pisze.
- Bez dochodów IKZE nie daje zwrotu podatku, a aplikacja zachęca do ich dodania.
- Pusta lub błędna kwota nie psuje ekranu, tylko pokazuje podpowiedź.

## Czego nie liczymy

Comiesięcznych wpłat, nieruchomości, podziału kwoty między kilka możliwości, prowizji maklerskich, zmian przepisów, rolowania limitów IKE na kolejne lata i ryzyka kursu walut.
