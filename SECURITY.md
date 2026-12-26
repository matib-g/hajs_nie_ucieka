# Security

## Report a vulnerability

Please don't open a public issue. Use the [private form](https://github.com/matib-g/hajs_nie_ucieka/security/advisories/new) instead. You need a GitHub account, and only you and the maintainer can see the report. Polish and English are both fine.

Describe what an attacker could do and how to reproduce it, with the app version and your system. Use a wallet with made-up data. Never send a real wallet, password, recovery key or bank statement.

One person runs this project in their spare time, so there is no guaranteed response time. Please give them a chance to release a fix before you publish the details.

Only the [latest release](https://github.com/matib-g/hajs_nie_ucieka/releases/latest) gets fixes.

## What counts

For example:

- reading or changing a password-protected wallet without the password or the recovery key,
- a password, recovery key or EODHD key saved or sent without protection,
- the app sending amounts, the number of units or other private data over the network,
- a bank statement or a file in the shared folder that runs code or reaches other files on the computer.

## Known limits

These are described in the app or the README, so they don't need a report:

- A wallet created without a password can be read by anyone with access to its folder.
- After a password is added to such a wallet, an older copy of `vault.json` still opens the data without it.
- The installers have no paid certificate, so macOS and Windows warn about them.
