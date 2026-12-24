# Specyfikacja: prognoza nadwyżki lub niedoboru w miesiącu

**Status:** Mati poprosił o tę funkcję 24 grudnia 2026 (cytat w `docs/zalozenia.md`). Zasady liczenia i treść podpowiedzi zaproponował Claude. Wszystkie kwoty są zmyślone.

## Cel

Rodzina wybiera miesiąc i od razu widzi, ile pieniędzy zostanie albo ilu zabraknie. Na tej podstawie decyduje, czy zainwestować nadwyżkę, obniżyć planowane wydatki, czy dołożyć z oszczędności.

## Jak liczymy

**Wynik miesiąca = dochód na rękę − wydatki zapłacone − wydatki zaplanowane − prognoza codziennych wydatków.**

### Dochód na rękę

- Liczymy tylko dochody aktywne w danym miesiącu.
- Składki i podatek liczymy dla każdej osoby za cały rok i dzielimy na miesiące proporcjonalnie do przychodu. Pracę, najem i działalność dzielimy osobno.
- Nie dodajemy korzyści ze wspólnego rozliczenia i z IKZE. Te pieniądze wracają dopiero po rocznym rozliczeniu, więc nie można ich wydać w danym miesiącu. Dlatego kwota jest niższa niż średnia na ekranie dochodów.
- Gdy nie znamy zasad podatkowych na dany rok, prognozy nie ma. Nie zgadujemy stawek.

### Zaplanowane wydatki

Raty z zobowiązań, wydatki cykliczne i jednorazowe wydatki, które nie są jeszcze zapłacone.

### Prognoza codziennych wydatków

- Codzienne wydatki to zakupy, paliwo i inne wpisy jednorazowe, których nikt nie planuje z góry.
- Bierzemy do sześciu ostatnich pełnych miesięcy. Pomijamy miesiące bez żadnego wydatku jednorazowego.
- Dla każdej kategorii liczymy medianę miesięcznych sum. Dzięki temu jedne wakacje albo komplet opon nie zawyżają prognozy.
- W bieżącym miesiącu odejmujemy to, co już zapłacono jednorazowo w tej kategorii. Wynik nie spada poniżej zera.
- Zaplanowany wydatek jednorazowy dodajemy do prognozy, bo zwykle jest czymś ponad codzienne zakupy.
- Miesiące, które już minęły, nie mają prognozy, tylko faktyczny wynik.

### Czego wynik nie obejmuje

Wpłat na cele, IKE i IKZE, zakupów aktywów ani nadpłat kredytów. To sposoby wykorzystania nadwyżki, a nie wydatki.

## Co widać na ekranie „Wydatki”

- W nagłówku: prognozowana nadwyżka albo niedobór wybranego miesiąca.
- Karta z wyliczeniem krok po kroku i z podpowiedziami.
- Pasek z bieżącym miesiącem i pięcioma następnymi, żeby niedobór było widać z wyprzedzeniem.

| Sytuacja | Podpowiedzi |
| --- | --- |
| Nadwyżka | Przejście do symulacji z kwotą nadwyżki, suma potrzebna co miesiąc na cele, pozostały limit IKE i IKZE w roku tego miesiąca, kredyt z najwyższym oprocentowaniem i przejście do kalkulatora nadpłaty, ostrzeżenie o niedoborze w kolejnych miesiącach |
| Niedobór | Największe zaplanowane wydatki jednorazowe, które można przełożyć lub zmniejszyć, kwota, którą da zmieszczenie się w limitach (`limity-wydatkow.md`), oraz stan zwykłych kont i lokat po dołożeniu brakującej kwoty |

Podpowiedzi pokazują możliwości i nie są poradą inwestycyjną. Porównanie różnych sposobów na tę kwotę opisuje `symulacja.md`.

## Przykład liczbowy

Dochody jak w przykładzie podatku w `pierwsza-wersja.md`: Anna 8 200 zł brutto, Piotr 14 000 zł brutto i 1 500 zł z najmu.

| Dochód | Rocznie | Składki | Podatek osobno, bez IKZE | Na rękę miesięcznie |
| --- | --- | --- | --- | --- |
| Praca Anny | 98 400 zł | 21 132,48 zł | 6 229 zł | 5 919,88 zł |
| Praca Piotra | 168 000 zł | 36 079,80 zł | 17 829 zł | 9 507,60 zł |
| Najem | 18 000 zł | – | 1 530 zł | 1 372,50 zł |
| **Razem** | | | | **16 799,98 zł** |

Wydatki jak w przykładzie z grudnia 2026, a dzisiaj jest 23 grudnia. Mediana z września, października i listopada:

- jedzenie: 2 530, 2 475 i 2 590 zł, czyli 2 530 zł,
- transport: 480, 545 i 2 155 zł (z oponami), czyli 545 zł.

| | Grudzień 2026 | Styczeń 2027 | Styczeń z naprawą auta za 9 000 zł |
| --- | --- | --- | --- |
| Dochód na rękę | 16 799,98 zł | 16 799,98 zł | 16 799,98 zł |
| Zapłacone i zaplanowane | 10 354,83 zł | 6 234,83 zł | 15 234,83 zł |
| Codzienne, prognoza | 390 zł + 115 zł = 505 zł | 3 075 zł | 3 075 zł |
| **Wynik** | **5 940,15 zł** | **7 490,15 zł** | **−1 509,85 zł** |

## Przypadki brzegowe

- Brak dochodów w aplikacji: zamiast wyniku jest zachęta do dodania dochodu.
- Dochód, który zaczyna się lub kończy w trakcie roku, liczy się tylko w swoich miesiącach.
- Brak historii wydatków: prognoza codziennych wydatków wynosi 0 zł, a aplikacja mówi, że jeszcze nie ma z czego jej policzyć.
