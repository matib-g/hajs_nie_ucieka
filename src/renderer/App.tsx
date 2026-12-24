import { useEffect, useState, type ReactNode } from 'react';
import type { IsoMonth } from '../core/dates';
import { AUTHOR_PAGE } from '../shared';
import { followPointer } from './components/Grosik';
import { Icon, type IconName } from './components/icons';
import { Notices } from './components/Notices';
import { RecoveryKey } from './components/RecoveryKey';
import { Tutorial } from './components/Tutorial';
import { Guide, GuideReminder } from './guide/Guide';
import { readProgress, screenOf, writeProgress, type GuideProgress } from './guide/steps';
import { AssetDetail } from './screens/AssetDetail';
import { BankImport } from './screens/BankImport';
import { DebtDetail } from './screens/DebtDetail';
import { Debts } from './screens/Debts';
import { Expenses } from './screens/Expenses';
import { GoalDetail } from './screens/GoalDetail';
import { Goals } from './screens/Goals';
import { Income } from './screens/Income';
import { Settings } from './screens/Settings';
import { newScenario, Simulation, type Scenario } from './screens/Simulation';
import { TaxAccounts } from './screens/TaxAccounts';
import { Wealth } from './screens/Wealth';
import { Welcome } from './screens/Welcome';
import { amountText } from './format';
import { useStore } from './store';

export type Route =
  | { name: Section; id?: string }
  | { name: 'asset' | 'debt' | 'goal'; id: string }
  | { name: 'import' }
  /** Opens the expenses of this month. */
  | { name: 'expenses'; month: IsoMonth }
  /** Opens the simulation with this amount. */
  | { name: 'simulation'; amount: number };
type Section = 'wealth' | 'debts' | 'expenses' | 'goals' | 'simulation' | 'income' | 'accounts' | 'settings';

export type Navigate = (route: Route) => void;

const SECTIONS: { name: Section; label: string; icon: IconName; note: string }[] = [
  { name: 'wealth', label: 'Majątek', icon: 'chart', note: 'note-green' },
  { name: 'debts', label: 'Zobowiązania', icon: 'percent', note: 'note-violet' },
  { name: 'expenses', label: 'Wydatki', icon: 'receipt', note: 'note-red' },
  { name: 'goals', label: 'Cele', icon: 'jar', note: 'note-teal' },
  { name: 'simulation', label: 'Symulacja', icon: 'race', note: 'note-indigo' },
  { name: 'income', label: 'Dochody i podatek', icon: 'briefcase', note: 'note-blue' },
  { name: 'accounts', label: 'IKE, IKZE, OKI', icon: 'shield', note: 'note-amber' },
  { name: 'settings', label: 'Ustawienia', icon: 'sliders', note: 'note-green' },
];

function sectionOf(route: Route): Section {
  if (route.name === 'asset') return 'wealth';
  if (route.name === 'debt') return 'debts';
  if (route.name === 'goal') return 'goals';
  if (route.name === 'import') return 'expenses';
  return route.name;
}

const THEME_KEY = 'theme';
/** Remembered by this computer only, once the tutorial is finished or skipped. */
const TUTORIAL_KEY = 'tutorial';
const GUIDE_KEY = 'guide';

function useTheme(): [boolean, () => void] {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const flip = () => {
    localStorage.setItem(THEME_KEY, dark ? 'light' : 'dark');
    setDark(!dark);
  };
  return [dark, flip];
}

interface ScreenProps {
  route: Route;
  navigate: Navigate;
  simulation: ReactNode;
  onTutorial(): void;
  /** Missing while the guide is already open. */
  onGuide: (() => void) | undefined;
}

function Screen({ route, navigate, simulation, onTutorial, onGuide }: ScreenProps) {
  const { data } = useStore();
  switch (route.name) {
    case 'asset': {
      const asset = data.asset.find((item) => item.id === route.id);
      if (asset) return <AssetDetail asset={asset} onBack={() => navigate({ name: 'wealth' })} />;
      break;
    }
    case 'debt': {
      const liability = data.liability.find((item) => item.id === route.id);
      if (liability) {
        return <DebtDetail liability={liability} onBack={() => navigate({ name: 'debts' })} onCalculate={() => navigate({ name: 'debts', id: liability.id })} />;
      }
      return <Debts navigate={navigate} />;
    }
    case 'goal': {
      const goal = data.goal.find((item) => item.id === route.id);
      return goal ? <GoalDetail goal={goal} navigate={navigate} /> : <Goals navigate={navigate} />;
    }
    case 'goals':
      return <Goals navigate={navigate} />;
    case 'debts':
      return <Debts navigate={navigate} selected={route.id} />;
    case 'expenses':
      return <Expenses navigate={navigate} initial={'month' in route ? route.month : undefined} />;
    case 'import':
      return <BankImport navigate={navigate} />;
    case 'simulation':
      return simulation;
    case 'income':
      return <Income navigate={navigate} />;
    case 'accounts':
      return <TaxAccounts navigate={navigate} />;
    case 'settings':
      return <Settings onTutorial={onTutorial} onGuide={onGuide} />;
  }
  // Also where an entry deleted on another computer leads back to.
  return <Wealth navigate={navigate} onGuide={onGuide} />;
}

export function App() {
  const { phase, data } = useStore();
  const [route, setRoute] = useState<Route>({ name: 'wealth' });
  const [scenario, setScenario] = useState<Scenario>(newScenario);
  const [tutorial, setTutorial] = useState(() => localStorage.getItem(TUTORIAL_KEY) === null);
  const [guide, setGuide] = useState<GuideProgress | null>(null);
  const [dark, flip] = useTheme();
  const section = sectionOf(route);
  const inside = phase === 'open' || phase === 'demo';
  const theme = `app ${dark ? 'dark' : 'light'} ${inside ? SECTIONS.find((item) => item.name === section)!.note : 'note-green'}`;

  useEffect(() => {
    // Newer Chromium returns a promise here, which React would mistake for a cleanup.
    void scrollTo(0, 0);
  }, [route]);
  useEffect(() => {
    if (inside) return;
    setRoute({ name: 'wealth' });
    setScenario(newScenario());
  }, [inside]);
  useEffect(() => {
    // A demo has its own guide, which leaves no trace. A new wallet starts with Grosik asking what to enter.
    const saved = phase === 'open' ? readProgress(localStorage.getItem(GUIDE_KEY)) : null;
    const empty = data.asset.length + data.liability.length + data.income.length + data.expense.length + data.person.length === 0;
    setGuide(saved ?? (phase === 'open' && empty ? { step: 'start', state: 'active' } : null));
    // Only opening a wallet matters, not what is entered later.
  }, [phase]);

  const changeGuide = (next: GuideProgress) => {
    setGuide(next);
    if (phase === 'open') localStorage.setItem(GUIDE_KEY, writeProgress(next));
  };
  const openGuide = () => {
    const step = guide?.step ?? 'start';
    changeGuide({ step, state: 'active' });
    navigate({ name: screenOf(step) });
  };
  const guiding = guide?.state === 'active';

  const navigate: Navigate = (next) => {
    if ('amount' in next) setScenario((current) => ({ ...current, amount: amountText(next.amount) }));
    setRoute(next);
  };

  if (phase === 'loading') return <div className={theme} />;
  const footer = (
    <footer className="footer">
      <span className="author">
        <span className="coin" aria-hidden="true" />
        <span>
          Stworzył{' '}
          <a href={AUTHOR_PAGE} target="_blank" rel="noreferrer" title="Otwórz profil na LinkedInie">
            Mateusz Nowicki-Gorol
          </a>
        </span>
      </span>
      <span>Hajs nie ucieka, licencja MIT</span>
    </footer>
  );

  return (
    <div className={theme} onMouseMove={followPointer}>
      {inside && (
        <nav className="sidebar" aria-label="Główne menu">
          <div className="sidebar-inner">
            <div className="brand serif">Hajs nie ucieka</div>
            <div className="menu">
              {SECTIONS.map((item) => (
                <button key={item.name} type="button" className="menu-item" aria-current={item.name === section ? 'page' : undefined} onClick={() => setRoute({ name: item.name })}>
                  <Icon name={item.icon} />
                  {item.label}
                </button>
              ))}
            </div>
            {guide?.state === 'paused' && <GuideReminder step={guide.step} onResume={openGuide} />}
            <button type="button" className="menu-item outlined" onClick={flip}>
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path d="M12 3a9 9 0 010 18z" fill="currentColor" />
              </svg>
              {dark ? 'Włącz dzień' : 'Włącz noc'}
            </button>
          </div>
        </nav>
      )}
      <div className="content">
        {inside ? (
          <>
            <RecoveryKey />
            <Notices onSettings={() => setRoute({ name: 'settings' })} />
            <Screen
              key={JSON.stringify(route)}
              route={route}
              navigate={navigate}
              simulation={<Simulation scenario={scenario} onChange={setScenario} />}
              onTutorial={() => setTutorial(true)}
              onGuide={guiding ? undefined : openGuide}
            />
            {guiding && <Guide step={guide.step} onChange={changeGuide} navigate={navigate} />}
          </>
        ) : (
          <Welcome />
        )}
        {footer}
        {tutorial && (
          <Tutorial
            onClose={() => {
              localStorage.setItem(TUTORIAL_KEY, 'seen');
              setTutorial(false);
            }}
          />
        )}
      </div>
    </div>
  );
}
