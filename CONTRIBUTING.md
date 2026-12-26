# Contributing

Thank you for wanting to help. Bug reports, ideas and code are all welcome, in Polish or English.

This is a hobby project run by one person, so an answer can take a while. Some good ideas will still get a "no", because the app should stay simple.

You don't need permission to change the app for yourself. The [MIT license](LICENSE) lets you fork it, change it and share your version, as long as you keep the license notice.

## Never post real financial data

Issues and pull requests are public. Leave out real statements, amounts, account numbers and names, also in screenshots and tests. Demo mode (*Zobacz demo* on the first screen) has a made-up family that you can use instead.

If you post something real by mistake, say so in the issue, and it will be deleted. Editing is not enough, because GitHub keeps the earlier text.

## Report a bug or suggest an idea

[Open an issue](https://github.com/matib-g/hajs_nie_ucieka/issues/new/choose) and pick a form. The forms are in Polish, like the app, but you can answer in English.

Report security problems privately, as described in [SECURITY.md](SECURITY.md).

## Change the code

Small fixes can go straight to a pull request. Looking for an idea? Pick any one task with the [help wanted](https://github.com/matib-g/hajs_nie_ucieka/labels/help%20wanted) label. Each says how hard it is and whether it needs code. Most don't, and doing a part of one already helps.

Open an issue and wait for an answer before you start on:

- a new feature or a change in how something is calculated,
- passwords, encryption, recovery keys or the format of saved files,
- anything that sends data over the network,
- a new dependency.

### Set up

You need [Node.js](https://nodejs.org/) 22.12 or newer. Fork the repository, clone your fork, and run:

```sh
npm install
npm run dev
```

[The README](README.md#code) shows what is where. The [specifications](docs/specs) describe how each feature should work. They are in Polish.

### Rules of the code

- The interface is in Polish. Code, comments and the README are in English.
- Money is stored as whole grosze (1 PLN = 100 grosze), and dates as `YYYY-MM-DD` text.
- Calculations belong in `src/core` and don't depend on the interface. A new financial rule starts with a numeric example in a specification and a test.
- Every tax rate or limit needs the year it applies to and a source in [docs/zasady-podatkowe.md](docs/zasady-podatkowe.md).
- New versions must still open wallets saved by older ones.

### Send a pull request

1. Keep it to one change, on its own branch.
2. Add or update tests when the behavior changes.
3. Run the checks:

   ```sh
   npm run typecheck
   npm test
   npm run test:e2e
   ```

   On Linux without a display, use `xvfb-run -a npm run test:e2e` for the last one.
4. Say what changed and how you checked that it works. One sentence or a screenshot from demo mode is enough. If something is missing, we will simply ask.

GitHub runs the same checks on Linux, and tests the packaged app on macOS and Windows. For new contributors they may wait until the maintainer starts them. Only the maintainer merges changes.

You can use AI tools. This project is built with Claude Code too. Just try the result yourself before you send it. If you like, tell us how AI helped, because we are curious what works for others.

By sending a pull request, you agree to publish your change under the [MIT license](LICENSE).
