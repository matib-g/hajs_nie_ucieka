# Specyfikacja: przewodnik z Grosikiem

**Status:** Mati poprosił o tę funkcję 24 grudnia 2026. Jego słowa są w `docs/zalozenia.md`. Kroki, teksty i szczegóły zaproponował Claude.

## Cel

Osoba, która pierwszy raz uruchamia aplikację, wpisuje cały swój portfel bez szukania po ekranach. Grosik pyta, co ma, otwiera właściwy formularz i mówi, skąd wziąć każdą liczbę.

Samouczek i przewodnik się uzupełniają. Samouczek pojawia się przed utworzeniem portfela i w czterech krokach mówi, jak działa aplikacja i gdzie są dane (`dostep-i-samouczek.md`). Przewodnik zaczyna się w pustym portfelu i pomaga go wypełnić.

## Kroki

| Krok | Pytanie | Co można dodać | Ekran |
| --- | --- | --- | --- |
| 1 | Kto korzysta z portfela | Osoby | Ustawienia |
| 2 | Ile jest na kontach | Konto osobiste, oszczędnościowe, walutowe, lokata | Majątek |
| 3 | Mieszkanie, samochód, coś cennego | Nieruchomości, samochody, inne | Majątek |
| 4 | ETF-y i akcje | ETF-y, akcje | Majątek |
| 5 | Obligacje i kruszce | Obligacje skarbowe, złoto, srebro, platyna, pallad | Majątek |
| 6 | Co spłacacie | Kredyt hipoteczny, kredyt gotówkowy lub raty, leasing | Zobowiązania |
| 7 | Skąd przychodzą pieniądze | Stałe dochody | Dochody i podatek |
| 8 | Jakie rachunki wracają | Stałe wydatki | Wydatki |

Osoby są pierwsze, bo potrzebują ich konta IKE, IKZE i OKI oraz dochody. Na końcu Grosik podaje majątek netto, pokazuje, co jest wpisane, a co pominięte, i proponuje następny ruch: import z banku, cel albo tegoroczne wpłaty na IKE i IKZE.

## Zasady

- Przewodnik stoi na dole okna i niczego nie blokuje. Każdy krok otwiera ekran, na którym te rzeczy potem się znajduje, więc przy okazji uczy menu.
- Formularze są te same co w reszcie aplikacji. Przewodnik wybiera tylko rodzaj pozycji i dodaje dymek Grosika, który zmienia się razem z polem. Poza przewodnikiem dymka nie ma.
- Po zapisaniu Grosik powtarza nazwę i wartość, żeby od razu było widać pomyłkę. Kliknięcie wpisu otwiera go do poprawy.
- Każdy produkt w banku to osobna pozycja. Grosik mówi to w kroku z kontami i przy polu z kwotą.
- ETF, akcja albo kruszec inny niż złoto bez pobieranej ceny jest wart tyle, ile za niego zapłacono. Grosik mówi to wprost i proponuje wpisanie dzisiejszej ceny.
- Po dodaniu konta IKE lub IKZE Grosik mówi, gdzie je potem znaleźć, i pyta o tegoroczne wpłaty, jeśli żadnej jeszcze nie ma. Od nich zależy pozostały limit.
- Gdy w kroku z dochodami nie ma jeszcze żadnej osoby, Grosik prosi najpierw o nią.
- Każdy krok można pominąć, cofnąć albo wybrać na pasku z monet.

## Kiedy się pojawia

- Sam pojawia się w portfelu, w którym nic jeszcze nie ma. Kto go odrzuci, więcej go sam nie zobaczy.
- „Dokończę później” chowa go, a w menu zostaje przycisk „Wróć do Grosika” z numerem kroku. Prowadzi do tego samego kroku, także po ponownym uruchomieniu.
- Zawsze można go otworzyć w Ustawieniach, a dopóki portfel jest pusty, także na ekranie Majątek.
- Miejsce w przewodniku pamięta tylko ten komputer. Wpisy trafiają do portfela od razu, więc przerwanie niczego nie gubi.
- W demo można go przejść na próbę. Nie zostawia wtedy śladu.

## Kiedy funkcja jest gotowa

Test całej aplikacji przechodzi przez przewodnik w nowym portfelu: dodaje osobę, konto, akcje z dzisiejszą ceną, raty i stały rachunek, przerywa w połowie, uruchamia aplikację ponownie i wraca do tego samego kroku. Na końcu majątek netto zgadza się z wpisanymi kwotami: 12 000 zł na koncie i 10 akcji po 150 zł, minus 1200 zł rat, czyli 12 300 zł.
