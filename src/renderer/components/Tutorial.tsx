import { useEffect, useRef, useState } from 'react';
import { GrosikFace } from './Grosik';
import { Hero } from './Hero';
import { Icon, type IconName } from './icons';
import { Dialog } from './ui';

interface Step {
  title: string;
  /** What Grosik says. */
  quote: string;
  note: string;
  pattern: 'wealth' | 'income' | 'debts' | 'goals';
  points: { icon: IconName; lead: string; text: string }[];
}

const STEPS: Step[] = [
  {
    title: 'Cześć, jestem Grosik',
    quote: 'Pilnuję, żeby hajs nie uciekł.',
    note: 'note-green',
    pattern: 'wealth',
    points: [
      { icon: 'wallet', lead: 'Wpiszcie, co macie i co spłacacie.', text: 'Konta, mieszkanie, ETF-y, akcje, kredyty. Gdy portfel będzie gotowy, przejdę z Wami przez to krok po kroku.' },
      { icon: 'receipt', lead: 'Dodajcie dochody i wydatki.', text: 'Wydatki wczytacie też z wyciągu z banku. Aplikacja powie, czy w miesiącu coś zostanie.' },
      { icon: 'jar', lead: 'Zaplanujcie resztę.', text: 'W menu czekają cele, nadpłata kredytu i symulacja, co zrobić z większą kwotą.' },
    ],
  },
  {
    title: 'Dane zostają u Was',
    quote: 'Nie mam nawet dokąd ich wysłać.',
    note: 'note-blue',
    pattern: 'income',
    points: [
      { icon: 'home', lead: 'Aplikacja nigdzie nie wysyła Waszych danych.', text: 'Nie ma konta ani serwera. Pliki leżą w folderze, który sami wybieracie.' },
      { icon: 'chart', lead: 'Internet służy tylko do notowań.', text: 'Aplikacja pyta NBP o kursy i złoto, a jeśli zechcecie, Yahoo albo EODHD o ceny ETF-ów, akcji i innych kruszców. Nie wysyła kwot ani liczby sztuk.' },
      { icon: 'people', lead: 'Rodzina może mieć wspólny folder.', text: 'Na Dysku Google jego program wysyła pliki do Google i na Wasze komputery.' },
    ],
  },
  {
    title: 'Hasło i klucz odzyskiwania',
    quote: 'Hasła nie podpowiem, bo sam go nie znam.',
    note: 'note-violet',
    pattern: 'debts',
    points: [
      { icon: 'shield', lead: 'Hasło szyfruje pliki.', text: 'Aplikacja nigdzie go nie zapisuje, więc nikt go Wam nie przypomni.' },
      { icon: 'key', lead: 'Klucz odzyskiwania ratuje, gdy je zapomnicie.', text: 'Po zalogowaniu wydrukujecie go zawsze, w Ustawieniach.' },
      { icon: 'unlocked', lead: 'Można też bez hasła.', text: 'Aplikacja otworzy się od razu, ale dane przeczyta każdy, kto ma dostęp do komputera lub folderu.' },
    ],
  },
  {
    title: 'Dobrze wiedzieć',
    quote: 'To co, liczymy?',
    note: 'note-teal',
    pattern: 'goals',
    points: [
      { icon: 'pencil', lead: 'Ceny ETF-ów i akcji mogą pobierać się same.', text: 'Yahoo albo EODHD włączycie w Ustawieniach. Bez tego wpisujecie je ręcznie.' },
      { icon: 'percent', lead: 'Podatki i prognozy to szacunki.', text: 'Pomagają podjąć decyzję, ale nie zastąpią doradcy.' },
      { icon: 'race', lead: 'Chcecie najpierw poćwiczyć?', text: 'Demo pokazuje zmyśloną rodzinę i niczego nie zapisuje. Ten samouczek znajdziecie potem w Ustawieniach.' },
    ],
  },
];

export function Tutorial({ onClose }: { onClose(): void }) {
  const [index, setIndex] = useState(0);
  const next = useRef<HTMLButtonElement>(null);
  const step = STEPS[index]!;
  const last = index === STEPS.length - 1;
  useEffect(() => next.current?.focus(), []);
  return (
    <Dialog title={step.title} onClose={onClose}>
      <div className={`tutorial ${step.note}`}>
        <Hero pattern={step.pattern}>
          <div className="tutorial-scene" key={index}>
            <div className="bubble">{step.quote}</div>
            <div className="grosik hopping">
              <GrosikFace />
            </div>
          </div>
        </Hero>
        <ul className="tutorial-points" aria-live="polite">
          {step.points.map((point) => (
            <li key={point.lead}>
              <span className="tile">
                <Icon name={point.icon} />
              </span>
              <span>
                <strong>{point.lead}</strong> {point.text}
              </span>
            </li>
          ))}
        </ul>
        <div className="row between">
          <div className="tutorial-progress" role="img" aria-label={`Krok ${index + 1} z ${STEPS.length}`}>
            {STEPS.map((item, position) => (
              <span key={item.title} className={position <= index ? 'coin' : 'coin empty-coin'} />
            ))}
          </div>
          <div className="row">
            {index > 0 ? (
              <button type="button" className="button quiet" onClick={() => setIndex(index - 1)}>
                Wstecz
              </button>
            ) : (
              <button type="button" className="button quiet" onClick={onClose}>
                Pomiń
              </button>
            )}
            <button ref={next} type="button" className="button" onClick={() => (last ? onClose() : setIndex(index + 1))}>
              {last ? 'Zaczynamy' : 'Dalej'}
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
