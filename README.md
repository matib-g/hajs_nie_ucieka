<img src="build/icon.png" alt="App icon: Grosik, a smiling coin with legs" width="128">

# Hajs nie ucieka

A desktop app that shows a family where its money is: assets, debts, expenses, income and the tax on it. Everything stays on your own computer or in a folder you share, encrypted with a password unless you choose to go without one.

The interface is in Polish and follows Polish rules for IKE, IKZE, OKI and income tax.

![Net worth screen with a chart, asset classes and lists of assets and debts](docs/images/wealth.png)

*All people and amounts in this repository are made up.*

## What it does

- **Net worth:** current and savings accounts, deposits, accounts in 15 foreign currencies, funds, shares, treasury bonds, gold, silver, platinum, palladium, property, cars and other valuables, with a chart over time and a breakdown by kind. Foreign money is converted to zlotys with the rates of the central bank. Every position opens to its own history and transactions. Prices of funds, shares and metals other than gold are typed in or fetched, as you choose.
- **Debts:** mortgages, cash loans and leases with a full schedule. Sliders show how much interest an overpayment saves and when the loan ends.
- **Expenses:** past months, planned one-off and recurring expenses, and a comparison with recent months. Loan instalments appear on their own.
- **Bank import:** reads the account history that Polish banks export as CSV or XLSX, suggests categories, and leaves out what is already there, including rent, loan instalments, and taxes already taken off the income. One click undoes it.
- **Monthly forecast:** what will be left or missing in a month, from take-home pay, planned expenses and typical everyday spending, with ways to use a surplus or cover a gap.
- **Spending limits:** a monthly limit per category. The app says what is left and warns when planned or typical spending will go over it. Past months keep the limits they had.
- **Simulation:** what an amount turns into after 1 to 30 years if it overpays a loan, buys a fund on IKE, IKZE or OKI, bonds or gold, or stays in savings. The options race each other, and the result stays hidden until the finish. It counts taxes and costs, shows every assumption, and tells how fast a fund has to grow to beat the overpayment.
- **Goals:** an amount and a date, for example for a holiday. The app says how much to put aside every month and whether the recent pace is enough. A goal counts its own deposits or follows the value of chosen assets.
- **Income and tax:** employment, a one-person business, private rental and other income, with the yearly tax, joint filing and IKZE deductions. A business can use the tax scale, the linear tax or the lump sum, and the app counts its social and health contributions.
- **Tax reliefs:** the child credit with its payout, the zero tax for the young, large families, people who moved back and working seniors, and deductions for home insulation, donations, rehabilitation and internet. The app says how much they save, and why one does not count.
- **IKE, IKZE, OKI:** yearly limits, deposits and an estimate of the OKI tax.
- **Tutorial:** four short steps on the first start: what to enter, where the data is and how to get back in after losing the password.
- **Guided start:** in an empty wallet Grosik the coin leads through eight steps, from people and accounts to loans and bills. He opens the right form, says where to find each number, and waits in the menu when interrupted.
- **Demo:** a made-up family to click through. It saves nothing.

![Monthly forecast with a predicted shortfall and ways to cover it](docs/images/forecast.png)

![Spending by category with monthly limits, two of them exceeded](docs/images/limits.png)

![Import of a made-up bank statement with suggested categories](docs/images/import.png)

![Yearly tax with a business next to two salaries and rental income](docs/images/income.png)

![Tax reliefs for two children, home insulation and donations](docs/images/reliefs.png)

![Simulation that compares overpaying two loans, a fund on IKE and gold](docs/images/simulation.png)

![Goals shown as jars that fill up with coins](docs/images/goals.png)

![First step of the tutorial, told by Grosik the coin](docs/images/tutorial.png)

![Grosik the coin asks what to add next, with one account already entered](docs/images/guide.png)

![Overpayment calculator with sliders and two balance curves](docs/images/debts.png)

## Install it

Download the file for your computer from the [latest release](https://github.com/matib-g/hajs_nie_ucieka/releases/latest):

- **macOS:** open the `.dmg` and drag Grosik to Applications. One file works on Apple silicon and Intel Macs.
- **Windows 10 and 11:** run the `.exe`. It needs no administrator rights.

The app has no paid certificate, so both systems warn about it the first time. Windows 11 with Smart App Control turned on blocks it completely. [Step-by-step instructions](docs/instalacja.md) (in Polish) cover that and updates.

## Run it from source

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```sh
npm install
npm run dev        # start the app
npm run dist:mac   # build a .dmg into dist/ (on a Mac)
npm run dist:win   # build an installer into dist/ (on Windows)
```

`npm run dist:mac:universal` builds the file for both kinds of Macs. `npm run icon` redraws the app icon from the same component that draws Grosik in the app.

To release a version, change `version` in `package.json` and start the CI workflow by hand on `main`. It tests the packaged app on macOS and Windows and drafts a GitHub release with it.

## How sharing works

Pick a folder that Google Drive syncs, and open the same folder on the other computers with the same password. No account or server is involved, and the app never signs in to Google.

- Each computer only adds files to its own directory, so two people never overwrite each other's file.
- The app merges the changes. If two people edit the same item, it asks which version to keep.
- "Move wallet" (*Przenieś portfel*) in the settings copies everything to another folder, for example from your disk to Google Drive or back, and checks the copy before switching. The old files stay, and other computers that use them learn about the move. Moving back joins the entries from both folders.
- Files are encrypted with AES-256-GCM. The key is protected by the password through scrypt.
- A new wallet comes with a recovery key to print, now or at any time while the wallet is open. It sets a new password if you forget the old one. Without the password and the key, nobody can read the data.
- You can also create a wallet without a password. It opens on its own, but anyone with access to the computer or the folder can read it. A password can be added later.

## What goes over the network

The app never sends your amounts or the number of units you hold. It asks only for public prices:

- **National Bank of Poland:** exchange rates and the gold price. The request names a currency or gold.
- **Funds, shares, silver, platinum and palladium:** nothing, unless you choose a source in the settings. The source then sees the symbols you ask about and the text you search for.
  - **Yahoo Finance** needs no account. It is an unofficial source: [Yahoo's terms](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html) forbid automated access without permission, and it can stop working at any time.
  - **[EODHD](https://eodhd.com/)** needs your own free API key. The free plan covers one person and does not let them share the key or the prices.

Fetched prices and the key stay encrypted on the computer that uses them, outside the shared folder. Another computer shows the last price typed by hand until it has a source of its own.

## Limits of this version

- Update the app on every computer that shares a wallet. Version 0.2.0 cannot read foreign accounts, metals other than gold and other valuables, and says so.
- Interest on deposits and savings accounts is not calculated. Type in the new balance instead.
- Fund and share prices are closing prices, fetched once a day or typed in by hand. The free EODHD plan answers 20 requests a day, one for each symbol, and covers the past year.
- The app does not notice share splits. After one, correct the number of units.
- The bank import was built from descriptions of the export files and tested on made-up ones, not on real statements. If a file is read wrongly, you can point at the right columns.
- Interest is calculated monthly, so a schedule can differ slightly from the bank's.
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

## Contributing

Bug reports, ideas and pull requests are welcome, in Polish or English. Start with [CONTRIBUTING.md](CONTRIBUTING.md), and report security problems [privately](SECURITY.md). Never post real financial data.

## License

[MIT](LICENSE). Created by Mateusz Nowicki-Gorol.
