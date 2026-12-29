import { TYPES_OF, type Asset, type AssetKind, type EntityType, type Household, type Liability } from '../../core/model';
import type { IconName } from '../components/icons';
import type { Tips } from '../forms/FormDialog';

/** Where the family is in the guide. Remembered by this computer only. */
export interface GuideProgress {
  step: StepId;
  state: 'active' | 'paused' | 'over';
}

export const STEP_IDS = ['start', 'people', 'accounts', 'property', 'funds', 'bonds', 'debts', 'income', 'bills', 'finish'] as const;
export type StepId = (typeof STEP_IDS)[number];

/** Which form a button opens. */
export type FormChoice =
  | { form: 'person' | 'income' | 'expense' }
  | { form: 'asset'; kinds: AssetKind[] }
  | { form: 'debt'; kind: Liability['kind'] };

export interface GuideAction {
  label: string;
  icon: IconName;
  opens: FormChoice;
  tips: Tips;
}

export interface GuideStep {
  id: Exclude<StepId, 'start' | 'finish'>;
  /** Short name for the list of steps. */
  name: string;
  screen: 'settings' | 'wealth' | 'debts' | 'income' | 'expenses';
  question: string;
  text: string;
  /** Follows the name and the value of what was just added. */
  more: string;
  /** The button that leaves the step when nothing was added. */
  skip: string;
  actions: GuideAction[];
  /** Entries that belong to this step, also when they were added outside the guide. */
  entries(data: Household): { type: EntityType; id: string }[];
}

const assets = (data: Household, ...classes: Asset['class'][]) =>
  data.asset.filter((asset) => classes.includes(asset.class)).map(({ id }) => ({ type: 'asset' as const, id }));

const OWNER = 'Czyje to jest? „Wspólne” też jest dobrą odpowiedzią.';
const FUND_ACCOUNT = 'Gdzie leżą? Na IKE, IKZE i OKI obowiązują inne podatki, więc to ważne.';

const BALANCE_DATE = 'Z którego dnia jest ta kwota? Dzisiejsza data już tu jest.';
const BANK = 'Nazwa banku przyda się, gdy macie konta w kilku miejscach.';
const accountTips = (form: string, name: string, amount: string): Tips => ({
  form,
  fields: { name, bank: BANK, account: 'Zostawcie „Zwykłe”, chyba że to konto IKE, IKZE albo OKI.', person: OWNER, date: BALANCE_DATE, amount },
});

const fundTips = (name: string): Tips => ({
  form: 'Otwórzcie obok rachunek maklerski, a wpiszemy to raz-dwa.',
  fields: {
    name,
    account: FUND_ACCOUNT,
    person: 'Konto IKE, IKZE i OKI zawsze ma jednego właściciela.',
    currency: 'W tej walucie podacie cenę jednej sztuki, jeśli będziecie wpisywać ją ręcznie.',
    date: 'Było kilka zakupów? Wpiszcie je razem, z datą ostatniego. Dokładną historię możecie dodać później.',
    units: 'Tyle, ile macie dzisiaj. Ułamki też liczę, na przykład 12,5.',
    amount: 'Ile złotych kosztowały wszystkie te sztuki razem?',
  },
});

const LOAN_TIPS: Tips['fields'] = {
  principal: 'Ile zostało do spłaty dzisiaj? To saldo kapitału z aplikacji banku, bez przyszłych odsetek.',
  months: 'Ile rat jeszcze zostało, a nie ile było na początku.',
  firstPayment: 'Kiedy bank pobierze najbliższą ratę?',
  payments: 'Równe są co miesiąc takie same, a malejące trochę niższe z każdą ratą. Rodzaj jest w umowie.',
  percent: 'Całe oprocentowanie z aplikacji banku, z marżą. To nie jest RRSO.',
};

export const STEPS: GuideStep[] = [
  {
    id: 'people',
    name: 'Osoby',
    screen: 'settings',
    question: 'Kto korzysta z tego portfela?',
    text: 'Dodajcie każdą dorosłą osobę, także siebie. Od osoby zależy podatek oraz limity IKE, IKZE i OKI.',
    more: 'Ktoś jeszcze?',
    skip: 'Pomiń',
    actions: [{ label: 'Dodaj osobę', icon: 'people', opens: { form: 'person' }, tips: { form: 'Wystarczy imię. Zobaczycie je przy kontach i dochodach.', fields: {} } }],
    entries: (data) => data.person.map(({ id }) => ({ type: 'person', id })),
  },
  {
    id: 'accounts',
    name: 'Konta i lokaty',
    screen: 'wealth',
    question: 'Ile macie na kontach?',
    text: 'Każde konto i każdą lokatę dodajcie osobno, z kwotą tylko tej jednej pozycji. Akcje, ETF-y i obligacje będą w następnych krokach.',
    more: 'Jest jeszcze jakieś konto albo lokata, choćby w tym samym banku?',
    skip: 'Nie mamy, dalej',
    actions: [
      {
        label: 'Konto osobiste',
        icon: 'wallet',
        opens: { form: 'asset', kinds: ['checking'] },
        tips: accountTips(
          'Konto, z którego na co dzień płacicie. Oszczędności i lokaty z tego samego banku dodacie osobno.',
          'Nazwijcie je po swojemu, na przykład „Konto wspólne”.',
          'Przepiszcie saldo tylko tego konta, a nie sumę wszystkiego, co macie w banku.',
        ),
      },
      {
        label: 'Konto oszczędnościowe',
        icon: 'coins',
        opens: { form: 'asset', kinds: ['savings'] },
        tips: accountTips('Nazwa, saldo i gotowe. Resztę możecie zostawić tak, jak jest.', 'Na przykład „Poduszka finansowa”.', 'Przepiszcie saldo tylko tego konta.'),
      },
      {
        label: 'Lokata',
        icon: 'lock',
        opens: { form: 'asset', kinds: ['deposit'] },
        tips: accountTips('Każdą lokatę dodajcie osobno.', 'Na przykład „Lokata na wakacje”.', 'Ile wpłaciliście? Odsetki dopiszecie, gdy lokata się skończy.'),
      },
      {
        label: 'Konto walutowe',
        icon: 'globe',
        opens: { form: 'asset', kinds: ['foreign'] },
        tips: {
          form: 'Kwotę wpiszcie w walucie konta, a na złotówki przeliczę ją sam. Lokata w walucie też tu pasuje.',
          fields: {
            name: 'Na przykład „Konto w euro”.',
            bank: BANK,
            accountCurrency: 'Kurs pobiorę z NBP, od razu i potem każdego dnia.',
            person: OWNER,
            date: BALANCE_DATE,
            amount: 'Saldo w walucie konta, bez przeliczania na złotówki.',
          },
        },
      },
    ],
    entries: (data) => assets(data, 'account', 'foreign'),
  },
  {
    id: 'property',
    name: 'Nieruchomości, samochody i inne',
    screen: 'wealth',
    question: 'Macie mieszkanie, samochód albo coś cennego?',
    text: 'Wpiszcie całą dzisiejszą wartość, nawet jeśli coś jeszcze spłacacie. Kredyt dodamy za chwilę i sam go odejmę.',
    more: 'Coś jeszcze?',
    skip: 'Nie mamy, dalej',
    actions: [
      {
        label: 'Dodaj nieruchomość',
        icon: 'home',
        opens: { form: 'asset', kinds: ['property'] },
        tips: {
          form: 'Mieszkanie, dom, działka albo garaż. Wystarczy szacunek.',
          fields: {
            name: 'Na przykład „Mieszkanie” albo „Działka nad jeziorem”.',
            person: OWNER,
            date: 'Z którego dnia jest ta wycena? Dzisiejsza data już tu jest.',
            amount: 'Za ile sprzedalibyście to dzisiaj? Podpowiedzą ogłoszenia z okolicy. Kredytu nie odejmujcie.',
          },
        },
      },
      {
        label: 'Dodaj samochód',
        icon: 'car',
        opens: { form: 'asset', kinds: ['car'] },
        tips: {
          form: 'Raz na pół roku wpiszcie nową wartość, bo auto powoli tanieje.',
          fields: {
            name: 'Na przykład marka i model.',
            person: OWNER,
            date: 'Z którego dnia jest ta wycena? Dzisiejsza data już tu jest.',
            amount: 'Za ile sprzedalibyście go dzisiaj? Podpowiedzą ogłoszenia podobnych aut.',
          },
        },
      },
      {
        label: 'Dodaj coś innego',
        icon: 'watch',
        opens: { form: 'asset', kinds: ['other'] },
        tips: {
          form: 'Zegarek, obraz, biżuteria, kolekcja. Wszystko, co dałoby się sprzedać.',
          fields: {
            name: 'Na przykład „Zegarek po dziadku” albo „Obraz z salonu”.',
            person: OWNER,
            date: 'Z którego dnia jest ta wycena? Dzisiejsza data już tu jest.',
            amount: 'Za ile realnie dałoby się to sprzedać? Podpowiedzą zakończone aukcje podobnych rzeczy.',
          },
        },
      },
    ],
    entries: (data) => assets(data, 'property', 'car', 'other'),
  },
  {
    id: 'funds',
    name: 'ETF-y i akcje',
    screen: 'wealth',
    question: 'Inwestujecie w ETF-y albo akcje?',
    text: 'Dodajcie osobno każdy ETF i każdą spółkę. Liczbę sztuk i zapłaconą kwotę znajdziecie na rachunku maklerskim.',
    more: 'Macie następną pozycję?',
    skip: 'Nie mamy, dalej',
    actions: [
      {
        label: 'Dodaj ETF',
        icon: 'chart',
        opens: { form: 'asset', kinds: ['etf'] },
        tips: fundTips('Na przykład „ETF na cały świat”.'),
      },
      {
        label: 'Dodaj akcje',
        icon: 'briefcase',
        opens: { form: 'asset', kinds: ['stock'] },
        tips: fundTips('Na przykład nazwa spółki.'),
      },
    ],
    entries: (data) => assets(data, 'fund'),
  },
  {
    id: 'bonds',
    name: 'Obligacje i kruszce',
    screen: 'wealth',
    question: 'A obligacje skarbowe, złoto lub srebro?',
    text: 'Każdy zakup obligacji dodajcie osobno, bo każdy ma swoje oprocentowanie. Złoto wycenię po cenie NBP.',
    more: 'Coś jeszcze?',
    skip: 'Nie mamy, dalej',
    actions: [
      {
        label: 'Dodaj obligacje',
        icon: 'paper',
        opens: { form: 'asset', kinds: ['bond'] },
        tips: {
          form: 'Wszystko, o co pytam, jest w potwierdzeniu zakupu.',
          fields: {
            name: 'Najlepiej symbol serii, bo po nim łatwo je potem znaleźć.',
            account: FUND_ACCOUNT,
            person: OWNER,
            bondRates: 'Zacznijcie od procentu na pierwszy rok. Kolejne dopiszecie, gdy będą znane.',
            date: 'Dzień zakupu jest ważny, bo od niego liczę odsetki.',
            units: 'Jedna obligacja ma wartość 100 zł.',
            amount: 'Zwykle to liczba obligacji razy 100 zł.',
          },
        },
      },
      {
        label: 'Dodaj złoto',
        icon: 'gold',
        opens: { form: 'asset', kinds: ['gold'] },
        tips: {
          form: 'Monety i sztabki policzę razem, w gramach.',
          fields: {
            name: 'Na przykład „Złote monety”.',
            person: OWNER,
            date: 'Kiedy je kupiliście? Może być w przybliżeniu.',
            units: 'Liczy się samo złoto, bez domieszek. Uncja to około 31,1 grama.',
            amount: 'Ile za nie zapłaciliście? Dzisiejszą wartość policzę z ceny NBP.',
          },
        },
      },
      {
        label: 'Dodaj inny kruszec',
        icon: 'gold',
        opens: { form: 'asset', kinds: [...TYPES_OF.metal] },
        tips: {
          form: 'Srebro, platyna albo pallad. Monety i sztabki policzę razem, w gramach.',
          fields: {
            kind: 'Każdy kruszec dodajcie osobno, bo każdy ma swoją cenę.',
            name: 'Na przykład „Srebrne monety”.',
            person: OWNER,
            date: 'Kiedy je kupiliście? Może być w przybliżeniu.',
            units: 'Liczy się sam kruszec, bez domieszek. Uncja to około 31,1 grama.',
            amount: 'Ile za nie zapłaciliście razem?',
          },
        },
      },
    ],
    entries: (data) => assets(data, 'bond', 'gold', 'metal'),
  },
  {
    id: 'debts',
    name: 'Kredyty i leasingi',
    screen: 'debts',
    question: 'Co spłacacie?',
    text: 'Dodajcie osobno każdy kredyt, raty i leasing. Policzę odsetki i to, ile da nadpłata.',
    more: 'Spłacacie coś jeszcze?',
    skip: 'Nic, dalej',
    actions: [
      {
        label: 'Kredyt hipoteczny',
        icon: 'home',
        opens: { form: 'debt', kind: 'mortgage' },
        tips: { form: 'Wszystko znajdziecie w aplikacji banku, w szczegółach kredytu.', fields: { name: 'Na przykład „Hipoteka”.', ...LOAN_TIPS } },
      },
      {
        label: 'Kredyt gotówkowy lub raty',
        icon: 'percent',
        opens: { form: 'debt', kind: 'cash' },
        tips: {
          form: 'Raty za telefon czy pralkę też się liczą.',
          fields: { name: 'Na przykład „Raty za pralkę”.', ...LOAN_TIPS, percent: 'Całe oprocentowanie z umowy, a nie RRSO. Przy ratach 0% wpiszcie zero.' },
        },
      },
      {
        label: 'Leasing',
        icon: 'car',
        opens: { form: 'debt', kind: 'lease' },
        tips: {
          form: 'Otwórzcie umowę leasingu, tam jest wszystko.',
          fields: {
            name: 'Na przykład „Leasing auta”.',
            assetValue: 'Cena auta lub sprzętu z umowy.',
            initialFee: 'Kwota, którą wpłaciliście na początku.',
            instalment: 'Tyle, ile płacicie co miesiąc.',
            buyout: 'Kwota, za którą na końcu możecie go wykupić.',
            months: 'Wszystkie raty z umowy, także te już zapłacone.',
            firstPayment: 'Dzień pierwszej raty z umowy. Dzięki niemu wiem, ile już spłaciliście.',
          },
        },
      },
    ],
    entries: (data) => data.liability.map(({ id }) => ({ type: 'liability', id })),
  },
  {
    id: 'income',
    name: 'Dochody',
    screen: 'income',
    question: 'Skąd przychodzą pieniądze?',
    text: 'Pensje, działalność, najem. Każdy dochód osobno. Policzę z nich podatek i to, ile zostaje Wam co miesiąc.',
    more: 'Jest jeszcze jakiś dochód?',
    skip: 'Pomiń',
    actions: [
      {
        label: 'Dodaj dochód',
        icon: 'briefcase',
        opens: { form: 'income' },
        tips: {
          form: 'Wystarczą nazwa i kwota, a przy działalności jeszcze podatek i składki.',
          fields: {
            name: 'Na przykład „Praca Anny”.',
            person: 'Kto to zarabia? Od tego zależy podatek.',
            kind: 'Umowa, działalność, najem czy coś innego? Każde ma inny podatek.',
            monthly: 'Przy umowie o pracę wpiszcie kwotę brutto z umowy, a nie przelew na konto.',
            from: 'Od kiedy wpływa ta kwota?',
          },
        },
      },
    ],
    entries: (data) => data.income.map(({ id }) => ({ type: 'income', id })),
  },
  {
    id: 'bills',
    name: 'Stałe rachunki',
    screen: 'expenses',
    question: 'Jakie rachunki do Was wracają?',
    text: 'Czynsz, prąd, internet, ubezpieczenie. Rat kredytów nie wpisujcie, bo już je liczę.',
    more: 'Jaki jest następny?',
    skip: 'Pomiń',
    actions: [
      {
        label: 'Dodaj stały wydatek',
        icon: 'receipt',
        opens: { form: 'expense' },
        tips: {
          form: 'Dodacie go raz, a potem będzie wracał sam.',
          fields: {
            name: 'Na przykład „Czynsz” albo „Internet”.',
            category: 'Po kategoriach zobaczycie, na co idą pieniądze.',
            amount: 'Rachunek bywa różny? Wpiszcie typową kwotę.',
            date: 'Kiedy trzeba zapłacić następnym razem? Kolejne terminy policzę.',
            every: 'Ubezpieczenie raz w roku też tu pasuje.',
          },
        },
      },
    ],
    // One-off expenses are not what this step asks about.
    entries: (data) => data.expense.filter((expense) => expense.every > 0).map(({ id }) => ({ type: 'expense', id })),
  },
];

export const screenOf = (id: StepId): GuideStep['screen'] => STEPS.find((step) => step.id === id)?.screen ?? 'wealth';

export const PRICE_TIPS: Tips = {
  form: 'Cenę akcji i ETF-ów pokazuje rachunek maklerski, a kruszców strona dealera.',
  fields: { amount: 'Cena jednej sztuki albo jednego grama, a nie całej pozycji.' },
};

export function readProgress(saved: string | null): GuideProgress | null {
  if (!saved) return null;
  const [state, step] = saved.split(':') as [GuideProgress['state'], StepId];
  return ['active', 'paused', 'over'].includes(state) && STEP_IDS.includes(step) ? { state, step } : null;
}

export const writeProgress = ({ state, step }: GuideProgress) => `${state}:${step}`;
