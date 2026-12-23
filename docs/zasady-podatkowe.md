# Zasady podatkowe: IKE, IKZE, OKI

Zebrane przez Claude 23 grudnia 2026 z serwisów finansowych, a nie z tekstów ustaw. Przed implementacją potwierdź każdą wartość w Dzienniku Ustaw lub Monitorze Polskim.

## Limity wpłat

| Konto | 2026 | 2027 |
| --- | --- | --- |
| IKE | 28 260 zł | 30 099 zł |
| IKZE | 11 304 zł | 12 039,60 zł |
| IKZE, działalność pozarolnicza | 16 956 zł | 18 059,40 zł |

Źródło: [ike-ikze.pl](https://ike-ikze.pl/blog/22/oficjalne-limity-ike-ikze-2027), które powołuje się na Monitor Polski 2026, poz. 1062 i 1081.

## Podatek przy wpłacie, wypłacie i zwrocie

| | IKE | IKZE |
| --- | --- | --- |
| Wpłata | Bez odliczenia | Odliczana od dochodu |
| Wypłata | Bez podatku od 60 lat, albo od 55 lat z prawem do emerytury | 10% całej kwoty, od 65 lat |
| Warunek wpłat | W co najmniej 5 latach kalendarzowych, albo ponad połowa wpłat najpóźniej 5 lat przed wnioskiem | W co najmniej 5 latach kalendarzowych |
| Zwrot przed czasem | 19% od zysku, możliwy częściowy | Cała kwota według skali PIT, tylko w całości |

Źródła: [topinwestycje.pl](https://topinwestycje.pl/wyplata-z-ike-ikze/), [analizy.pl](https://www.analizy.pl/oszczedzanie-na-emeryture/24561/ikze-indywidualne-konto-zabezpieczenia-emerytalnego).

## OKI od 1 stycznia 2027

- Podstawa: ustawa z 3 lipca 2026 o osobistych kontach inwestycyjnych, Dz.U. 2026 poz. 1098.
- Nie ma limitu wpłat. Jest limit zwolnienia: 100 000 zł średniej wartości kwalifikowanych aktywów, w tym najwyżej 25 000 zł oszczędnościowych.
- Powyżej zwolnienia podatek liczy się od wartości aktywów, nie od zysku. Jest należny także w roku straty.
- Stawka na 2027 rok to 0,85%. Później 19% stopy referencyjnej NBP z 31 października poprzedniego roku, co najmniej 0,1%.
- Podstawą jest średnia wartość aktywów na wszystkich OKI podatnika.
- Większość zagranicznych akcji, obligacji i funduszy można trzymać na OKI, ale nie obejmuje ich zwolnienie.
- Od 2030 roku limity zwolnienia są waloryzowane o inflację.

Przykład do testów: średnio 150 000 zł kwalifikowanych aktywów inwestycyjnych w 2027 roku daje (150 000 − 100 000) × 0,85% = 425 zł podatku.

Źródło: [analizy.pl](https://www.analizy.pl/tylko-u-nas/40515/oki-co-to-jest-i-jak-dziala), aktualizacja z 1 grudnia 2026.

## Wnioski dla modelu danych

- Stawki i limity trzymaj jako dane z rokiem obowiązywania, nie jako stałe w kodzie.
- Składnik na OKI potrzebuje klasy: inwestycyjny, oszczędnościowy albo niekwalifikowany.
- Limity IKE i IKZE dotyczą osoby, nie rodziny, więc każde konto musi mieć właściciela.
