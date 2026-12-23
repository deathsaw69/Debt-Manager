# Debt Manager

A budget app for one person on any number of devices. Screenshots are read on the phone, and expenses are encrypted with the budget code before they sync.

- `web/`: the app, served by GitHub Pages
- `android/`: the small Android app that opens it; GitHub builds the APK and puts it under Releases
- `database.rules.json`: the rules to paste into Firebase
- `web/config.js`: where the database address goes

The APK opens the hosted app, so changes in `web/` reach the phone without reinstalling.

Without the optional `KEYSTORE_B64` and `KEYSTORE_PASS` secrets, each APK build is signed with a new key. A phone must then uninstall the old APK before installing a newer one; opening the budget again with its code brings everything back.
