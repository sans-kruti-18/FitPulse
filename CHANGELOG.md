# Changelog

All notable changes to FitPulse, newest first. An entry is added automatically when a pull
request is merged into `main` (see `.github/workflows/changelog.yml`). Edit an entry by hand
if it needs more context; the workflow never rewrites existing entries.




## 2026-12-16

- **Added:** Initialize Activity Service with MongoDB ([#19](https://github.com/sans-kruti-18/FitPulse/pull/19)) by @sans-kruti-18
  - Touches `activityservice/`, `userservice/` (18 files)

## 2026-12-15

- **Changed:** Ignore closing keywords inside code in changelog entries ([#20](https://github.com/sans-kruti-18/FitPulse/pull/20)) by @rachitsgh
  - Closes #2: User passwords are stored in plain text
  - Touches `.github/`, `CHANGELOG.md` (3 files)
- **CI:** CI: build and test every service, not only userservice ([#22](https://github.com/sans-kruti-18/FitPulse/pull/22)) by @rachitsgh
  - Touches `.github/` (6 files)
- **CI:** Make the PR coverage comment plain and accurate ([#21](https://github.com/sans-kruti-18/FitPulse/pull/21)) by @rachitsgh
  - Touches `.git-blame-ignore-revs`, `.github/` (3 files)

## 2026-12-10

- **Changed:** Add CodeQL, secret scanning, API docs, coverage gate and formatting check ([#18](https://github.com/sans-kruti-18/FitPulse/pull/18)) by @rachitsgh
  - Touches `.git-blame-ignore-revs`, `.github/`, `.gitleaks.toml`, `.gitleaksignore`, `userservice/` (23 files)
- **CI:** Run the build check on every PR (prep for required checks) ([#16](https://github.com/sans-kruti-18/FitPulse/pull/16)) by @rachitsgh
  - Touches `.github/` (1 file)
- **Docs:** Add an auto-updating CHANGELOG.md ([#17](https://github.com/sans-kruti-18/FitPulse/pull/17)) by @rachitsgh
  - Touches `.github/`, `CHANGELOG.md` (4 files)

## 2026-12-09

- **CI:** Bring e2e tests and /e2e workflow to main (follow-up to #14) ([#15](https://github.com/sans-kruti-18/FitPulse/pull/15)) by @rachitsgh
  - Touches `.github/`, `userservice/` (5 files)
- **Fixed:** Fix minor user service issues: email case, Postman, Flyway schema, DI ([#13](https://github.com/sans-kruti-18/FitPulse/pull/13)) by @rachitsgh
  - Closes #8: Same email in different letter case can register twice
  - Closes #9: Postman collection has no URLs; Register uses GET
  - Closes #10: ddl-auto: update in the default config
  - Closes #11: Inconsistent dependency injection and duplicated response mapping
  - Touches `postman/`, `userservice/` (8 files)
- **Fixed:** Fix user service review issues: password hashing, secrets, error codes, tests ([#12](https://github.com/sans-kruti-18/FitPulse/pull/12)) by @rachitsgh
  - Closes #2: User passwords are stored in plain text
  - Closes #3: Database password is committed in a public repo
  - Closes #4: Duplicate email and missing user return 500 instead of 409/404
  - Closes #5: Two simultaneous sign-ups with the same email cause a 500
  - Closes #6: Build fails without a local Postgres (contextLoads test)
  - Touches `userservice/` (9 files)
- **Added:** Initial setup of User Service ([#1](https://github.com/sans-kruti-18/FitPulse/pull/1)) by @sans-kruti-18
  - Touches `postman/`, `userservice/` (17 files)
