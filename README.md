# Hajs nie ucieka

A desktop app that shows a family where its money is: assets, debts, expenses, income and the tax on it. Everything stays on your own computer or in a folder you share, encrypted with a password unless you choose to go without one.

The interface is in Polish and follows Polish rules for IKE, IKZE, OKI and income tax.

![Net worth screen with a chart, asset classes and lists of assets and debts](docs/images/wealth.png)

*All people and amounts in this repository are made up.*

## What it does

- **Net worth:** accounts, funds and shares, treasury bonds, gold, property and cars, with a chart over time and a breakdown by asset class. Every position opens to its own history and transactions. Prices of funds and shares can update on their own.
- **Debts:** mortgages, cash loans and leases with a full schedule. Sliders show how much interest an overpayment saves and when the loan ends.
- **Expenses:** past months, planned one-off and recurring expenses, and a comparison with recent months. Loan instalments appear on their own.
- **Bank import:** reads the account history that Polish banks export as CSV or XLSX, suggests categories, and leaves out what is already there, including rent and loan instalments. One click undoes it.
- **Monthly forecast:** what will be left or missing in a month, from take-home pay, planned expenses and typical everyday spending, with ways to use a surplus or cover a gap.
- **Simulation:** what an amount turns into after 1 to 30 years if it overpays a loan, buys a fund on IKE, IKZE or OKI, bonds or gold, or stays in savings. It counts taxes and costs, shows every assumption, and tells how fast a fund has to grow to beat the overpayment.
- **Goals:** an amount and a date, for example for a holiday. The app says how much to put aside every month and whether the recent pace is enough. A goal counts its own deposits or follows the value of chosen assets.
- **Income and tax:** employment, private rental and other income, with the yearly tax, joint filing and IKZE deductions.
- **IKE, IKZE, OKI:** yearly limits, deposits and an estimate of the OKI tax.
- **Tutorial:** four short steps on the first start: what to enter, where the data is and how to get back in after losing the password.
- **Demo:** a made-up family to click through. It saves nothing.

![Monthly forecast with a predicted shortfall and ways to cover it](docs/images/forecast.png)

![Import of a made-up bank statement with suggested categories](docs/images/import.png)

![Simulation that compares overpaying two loans, a fund on IKE and gold](docs/images/simulation.png)

![Goals shown as jars that fill up with coins](docs/images/goals.png)

![First step of the tutorial, told by Grosik the coin](docs/images/tutorial.png)

![Overpayment calculator with sliders and two balance curves](docs/images/debts.png)

## Run it

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```sh
npm install
npm run dev        # start the app
npm run dist:mac   # build a .dmg into dist/ (on a Mac)
```

The build is not signed with an Apple developer certificate, so macOS warns about it when you copy it to another computer.

## How sharing works

Pick a folder that Google Drive syncs, and open the same folder on the other computers with the same password. No account or server is involved, and the app never signs in to Google.

- Each computer only adds files to its own directory, so two people never overwrite each other's file.
- The app merges the changes. If two people edit the same item, it asks which version to keep.
- Files are encrypted with AES-256-GCM. The key is protected by the password through scrypt.
- A new wallet comes with a recovery key to print, now or at any time while the wallet is open. It sets a new password if you forget the old one. Without the password and the key, nobody can read the data.
- You can also create a wallet without a password. It opens on its own, but anyone with access to the computer or the folder can read it. A password can be added later.

## What goes over the network

The app sends requests to two places and never includes your amounts or the number of units you hold.

- **National Bank of Poland:** exchange rates and the gold price. The request names a currency or gold.
- **[EODHD](https://eodhd.com/):** closing prices of funds and shares, only after you add your own free API key in the settings. The request contains the key, the symbol and a starting day, or the text you search for, so EODHD can see which symbols your account asks about.

The free EODHD plan covers one person and does not let them share the key or the prices. That is why both stay encrypted on the computer where the key was typed, outside the shared folder. A computer without a key shows the last price typed by hand.

## Limits of this version

- Fund and share prices are closing prices, once a day. The free EODHD plan answers 20 requests a day, one for each symbol, and covers the past year.
- The app does not notice share splits. After one, correct the number of units.
- The bank import was built from descriptions of the export files and tested on made-up ones, not on real statements. If a file is read wrongly, you can point at the right columns.
- Interest is calculated monthly, so a schedule can differ slightly from the bank's.
- Business income and tax reliefs for children and young people are not there yet.
- The simulation uses today's tax rules and constant yearly growth. It is not investment advice.
- Tax results are estimates, not tax advice. Rates and their sources are in [docs/zasady-podatkowe.md](docs/zasady-podatkowe.md).

## Code

| Path | Contents |
| --- | --- |
| `src/core` | Calculations and data model, with no dependency on the interface |
| `src/storage` | Encryption, change files and merging |
| `src/main`, `src/preload` | Electron process and the narrow bridge to the page |
| `src/renderer` | React interface |
| `tests`, `e2e` | Unit tests and tests that drive the real app |

```sh
npm run typecheck
npm test
npm run test:e2e
```

The project is built with Claude Code from written [specifications](docs/specs). Their numeric examples are unit tests. Documents in `docs` are in Polish.

## License

[MIT](LICENSE). Created by Mateusz Nowicki-Gorol.
