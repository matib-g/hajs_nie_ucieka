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

Small fixes can go straight to a pull request. If you want something bigger, look for the [help wanted](https://github.com/matib-g/hajs_nie_ucieka/labels/help%20wanted) label. Those tasks need something that an AI tool doesn't have: your own documents, a conversation with someone, your taste or a real measurement. Some of them need no code at all.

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
4. Fill in the template: what changed and why, the proof that it works, and how you used AI. The proof can be a test, a measurement before and after, or a screenshot from demo mode.

GitHub runs the same checks on Linux, and tests the packaged app on macOS and Windows. For new contributors they may wait until the maintainer starts them. Only the maintainer merges changes.

### Working with AI tools

Use them if you like. This project is built with Claude Code too. When code is quick to write, checking it is the part that counts, so every pull request answers three questions:

- **What did you hand over to AI?** The task in your own words is enough. You don't need to paste the whole conversation.
- **What did you check yourself?** Say what you ran, compared or clicked, not that "tests pass".
- **What did you reject or change, and why?** If nothing, say so.

If you didn't use AI, write that and answer only the second question. Send only changes that you understand and can explain. A pull request without proof that it works may be closed without a review.

By sending a pull request, you agree to publish your change under the [MIT license](LICENSE).
