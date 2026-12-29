# Specyfikacja: rodzaje aktywów, konta walutowe, kruszce i inne

**Status:** Mati poprosił o te zmiany 29 grudnia 2026, po wpisaniu własnego portfela. Jego słowa są w `docs/zalozenia.md`. Szczegóły zaproponował Claude. Wszystkie kwoty są zmyślone.

## Cel

Rodzina widzi, ile ma na lokatach, ile na koncie oszczędnościowym, a ile w ETF-ach i akcjach. Przy wpisywaniu wiadomo, że każdy produkt to osobna pozycja. Da się wpisać także konto w obcej walucie, srebro, platynę, pallad i cenne rzeczy.

## Rodzaje

| Grupa w podziale | Rodzaj | Skąd wartość |
| --- | --- | --- |
| Konta i lokaty | Konto osobiste, konto oszczędnościowe, lokata | Saldo wpisane ręcznie |
| Konta i lokaty | Konto walutowe | Saldo w walucie konta × średni kurs NBP |
| ETF-y i akcje | ETF, akcje | Liczba sztuk × cena × kurs NBP (`notowania.md`) |
| Obligacje | Obligacje skarbowe | Wartość nominalna i odsetki do dziś |
| Kruszce | Złoto | Gramy × cena NBP |
| Kruszce | Srebro, platyna, pallad | Gramy × cena uncji w dolarach / 31,1034768 × kurs NBP |
| Nieruchomości, samochody | Nieruchomość, samochód | Wycena wpisana ręcznie |
| Inne | Zegarek, dzieło sztuki, biżuteria, kolekcja | Wycena wpisana ręcznie |

## Zasady

### Podział majątku

- Wykres ma jeden kolor na grupę, a rodzaje w grupie dzielą przerwy. Kilkanaście kolorów byłoby nie do odróżnienia.
- Grupa z kilkoma rodzajami pokazuje pod sobą kwotę i udział każdego z nich. Grupa z jednym rodzajem nosi jego nazwę, na przykład „Lokaty”.
- Rodzaj można zmienić w edycji, ale tylko w ramach grupy, bo inna grupa potrzebuje innych liczb.

### Konta

- Każde konto i każda lokata to osobna pozycja z kwotą tylko tego produktu. Mówią to przewodnik i podpowiedź pod polem z kwotą.
- Pole „Bank” jest opcjonalne. Podpowiada popularne banki i te już wpisane, ale przyjmuje każdą nazwę.

### Konta walutowe

- Saldo, wpłaty i wypłaty wpisuje się w walucie konta. Majątek zawsze jest w złotych.
- Waluty: EUR, USD, GBP, CHF, CZK, NOK, SEK, DKK, HUF, RON, UAH, TRY, CAD, AUD i JPY. Wszystkie mają kurs w tabeli A NBP. Te same waluty działają przy ETF-ach i akcjach.
- Obowiązuje kurs z danego dnia lub ostatni wcześniejszy. NBP oddaje 255 ostatnich notowań, więc dla starszego salda bierzemy najstarszy znany kurs. Bez żadnego kursu wartość to 0 zł i aplikacja pisze, że go brakuje.
- Nie pokazujemy zysku, bo wpłaty są w innej walucie niż majątek.
- Konta walutowe liczą się do oszczędności, z których można pokryć niedobór w budżecie.

### Kruszce

- NBP podaje tylko cenę złota. Srebro, platyna i pallad mają cenę wpisaną ręcznie albo ze źródła wybranego w Ustawieniach dla ETF-ów i akcji, na tych samych zasadach.
- W EODHD to symbole `XAGUSD.FOREX`, `XPTUSD.FOREX` i `XPDUSD.FOREX`. Yahoo nie ma cen spot, więc bierzemy najbliższe kontrakty terminowe: `SI=F`, `PL=F` i `PA=F`. Różnią się od ceny spot nieznacznie.
- Bez źródła i bez wpisanej ceny kruszec jest wart tyle, ile za niego zapłacono. Grosik prosi wtedy o dzisiejszą cenę.

### Pozycje ze starszych wersji

- Aplikacja nie zgaduje po cichu, czym jest stara pozycja. Na ekranie Majątek pojawia się przycisk „Wybierz rodzaje”, który otwiera jedno okno ze wszystkimi takimi pozycjami. Podpowiedź na podstawie nazwy („lokata”, „oszczędności”, „ETF”) widać przed zapisaniem.
- Do czasu wyboru pozycja działa jak dotąd. Kwoty i historia się nie zmieniają.
- Konto IKE, IKZE lub OKI wpisane jedną kwotą nie musi mieć rodzaju, więc o nie nie pytamy.

## Przykłady

**Konto w euro.** Saldo 1 200 EUR z 5 grudnia, kurs 4,25 zł z 1 grudnia: **5 100 zł**. 20 grudnia wpłata 300 EUR i kurs 4,30 zł: 1 500 × 4,30 = **6 450 zł**, z czego nowe pieniądze to 300 × 4,30 = 1 290 zł.

**Srebro.** 500 g, cena 40 USD za uncję, kurs 4,00 zł: 500 / 31,1034768 × 40 × 4 = **2 572,06 zł**.

**Podział.** Konto osobiste 1 000 zł, konto oszczędnościowe 2 000 zł, lokata 3 000 zł, konto walutowe warte 500 zł, ETF 1 500 zł, akcje 1 000 zł, złoto 500 zł, srebro 250 zł, zegarek 250 zł. Razem 10 000 zł: konta i lokaty 65% (10, 20, 30 i 5%), ETF-y i akcje 25% (15 i 10%), kruszce 7,5% (5 i 2,5%), inne 2,5%.

## Zapis danych

- Aktywo ma nowe pola `type` i `bank`. Dane z wersji 0.2.0 nie mają tych pól i otwierają się bez zmian.
- Konto walutowe, kruszec inny niż złoto i „inne” to nowe klasy (`foreign`, `metal`, `other`). Wersja 0.2.0 ich nie zna: pokaże, że nie może odczytać pliku, a resztę danych wczyta. Gdyby były zapisane jak zwykłe konto lub złoto, policzyłaby euro jako złotówki, a srebro po cenie złota.
- Wersja 0.2.0 otworzy zwykłe konta i ETF-y z nowymi polami, ale po ich edycji zgubi rodzaj i bank. Dlatego program trzeba zaktualizować na wszystkich komputerach.

## Czego nie robimy

Kryptowalut, naliczania odsetek od lokat i kont, rat i kredytów w obcych walutach, wyceny biżuterii i dzieł sztuki z internetu oraz zamiany konta w złotych na walutowe. Takie konto trzeba dodać od nowa.

## Kiedy funkcja jest gotowa

- Przykłady powyżej są testami.
- Test otwiera portfel zapisany kodem wersji 0.2.0, sprawdza kwoty, uzupełnia rodzaj i sprawdza je ponownie.
- Test całej aplikacji dodaje konto w euro, lokatę, zegarek i srebro, najpierw bez źródła cen, a potem z podstawionymi odpowiedziami Yahoo, i sprawdza sumę oraz podział. Drugi test wybiera rodzaje w starym portfelu.
- Kursy NBP i odpowiedzi Yahoo dla trzech kruszców obejrzeliśmy na prawdziwych zapytaniach. Symbole EODHD pochodzą z [jego strony](https://eodhd.com/financial-summary/XAGUSD.FOREX), bo klucz demonstracyjny ich nie obejmuje.
