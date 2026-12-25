# Contributing

These rules hold in every repository of the CoE BHT Command Center organization. What is special to this repository is in `README.md`.

## Language

| Part                                                                                                                     | Language                                                                             |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Names in code: files, folders, variables, functions, types, tables, columns, tests, scripts, environment variables       | English                                                                              |
| Code comments, log lines, error messages for developers, script output, test titles                                      | English                                                                              |
| API documentation (Swagger), also when the endpoint answers in Indonesian                                                | English                                                                              |
| GitHub: branches, commits, tags, releases, pull requests, issues, labels, reviews, replies, workflow and step names      | English                                                                              |
| README and developer documents                                                                                           | English                                                                              |
| Text that a user of the product reads or hears: screens, screen-reader labels, emails, answers of the app, web addresses | Indonesian and English, kept in the data and translation files, not between the code |
| User guides for the CoE                                                                                                  | Indonesian, with English where the documentation site has both                       |

- Git history is not rewritten. Old commits, branches and closed pull requests keep their language.
- Indonesian that still stands in the code is translated in the change that touches that part, or in one change of its own that alters no behaviour. New Indonesian is not added.
- Official names stay as they are: SINTA, KM-13, Telkom University, the title of a document or a grant.
- Indonesian stays where it is the data that the code handles: prompts, patterns for Indonesian documents, word lists, test input, a quoted example, an old address.
- A table, column, route, permission code or key that is stored or shared between repositories keeps its name (`divisions`, `nama_pengusul`). A rename is one change across all repositories. New ones are English.

## Names

- Use the common programming term: `fetchMembers`, `isLoading`, `retryCount`. No abbreviations that a new developer has to ask about, no invented words.
- A translation key says the place or purpose in English, not the sentence: `supervisorsLoadError`, not `pembimbingBelumDapatDimuat`. No number at the end.
- A test title is a sentence that states the behaviour: `rejects an unknown cluster`. A test file has the name of what it tests, not of a work phase.
- One English word for one idea in all repositories:

| Word on the screen    | Name in code                                           |
| --------------------- | ------------------------------------------------------ |
| Tinjauan              | `review`                                               |
| Anggota               | `member`                                               |
| Klaster               | `cluster`; the backend already stores it as `division` |
| Konten                | `content`                                              |
| Hibah                 | `grant`                                                |
| Rekam                 | `record`                                               |
| Pengajuan             | `submission`                                           |
| Kegiatan              | `activity`                                             |
| Peran                 | `role`                                                 |
| Pembimbing            | `supervisor`                                           |
| Karya                 | `work`                                                 |
| Pemberi dana          | `funder`                                               |
| Mitra                 | `partner`                                              |
| Berita                | `news`                                                 |
| Pustaka               | `library`                                              |
| Kontrak Manajemen, KM | `km`                                                   |

- The style of the language applies: `camelCase` and `PascalCase` in TypeScript, `snake_case` in Python and SQL. Files keep the pattern of their folder.

## Comments in code

- Write a comment only for what the code cannot show: the reason, a limit, a rule from outside, a danger.
- Write full English sentences in the present tense. Keep it short.
- Do not repeat the code, name an author, keep a date or leave old code in a comment.
- A function with a rule that the caller must know gets a comment above it. Use `/** */` in TypeScript when the editor should show it, and a docstring in Python that starts with what the function returns or does.
- A known limit is written as `shortcut: <the limit>, <when to change it>`. Open work goes into an issue, not into a `TODO` comment.

## Messages

- A log line is a fixed English text. Changing values go into fields, not into the sentence.
- A thrown error is English and for developers. What the user reads comes from the text files, never from the error itself.
- The code decides by a status, code or key, never by the words of a message.

## Branches

`<type>/<short-name>` in lower case with hyphens, two to five words: `feat/member-export`, `fix/sign-in-limit`. One branch holds one purpose. It is deleted after the merge. Nothing is pushed to `main` directly.

Two programs make their own branches: Dependabot (`dependabot/...`) and the content editor (`content/<time>`).

## Commits

Conventional Commits: `<type>(<optional area>): <what changes>`.

| Type                   | Use                                                        |
| ---------------------- | ---------------------------------------------------------- |
| `feat`                 | A user or developer can do something new                   |
| `fix`                  | A fault is gone                                            |
| `docs`                 | Only documents                                             |
| `refactor`             | The same behaviour with other code                         |
| `test`                 | Only tests                                                 |
| `perf`                 | The same result, faster                                    |
| `ci`, `build`, `chore` | Workflows, packages, upkeep                                |
| `content`              | Content of the landing page, written by the content editor |
| `revert`               | An earlier change is taken back                            |

- Write an order in the present tense, no full stop, up to 72 characters: `fix: count each visitor behind the proxy`.
- The body says why, when the title does not show it. A breaking change gets `!` after the type and a line `BREAKING CHANGE:`.
- No AI is named as author or co-author.

## Pull requests

- One purpose, small enough to read in one sitting. The title has the form of a commit, because it becomes the commit.
- The description has these parts. Leave out a part that has nothing to say.

```text
## What
What changes for the user or the developer.

## Why
The fault or the need. "Closes #12" when an issue exists.

## Checked
Commands and clicks with their result. Name what was not checked.

## Risk
What can break, data or settings that must change, and how to undo it.
```

- A change on a screen gets a picture without personal data.
- Merge when the checks pass. Squash, so `main` gets one commit per change.
- A pull request of the content editor has the title `content: <what changes>` and the same four parts. One of Dependabot keeps its own form.

## Issues

- Open an issue for a fault or a wish that is not solved the same day and that another developer must be able to find. Search first.
- The title says what is wrong or wanted, without a tag: `Export of members leaves out the cluster`.
- One of the labels `bug`, `enhancement`, `documentation` or `question`.

```text
Bug                                Wish
## What happens                    ## Need
## What should happen              ## Result that is wanted
## Steps to repeat                 ## Done when
## Version and browser
```

- Close it with the pull request that solves it, or with one line that says why it is not done.
- Security faults are never written in an issue of a public repository. They go to the repository owner directly.

## Reviews and replies on GitHub

- Write to the change, not to the person. Say what is wrong, where, and what would solve it.
- Start a remark that does not block the merge with `Nit:`, a question with `Question:`.
- Answer each remark with the change made or the reason against it, then resolve it.

## Never in GitHub

Passwords, keys, `.env` files, KM data, member details, grant names and amounts, internal activities. The repositories of the web, the landing page and the specification are public.

## Quick answers

| Question                                       | Answer                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------- |
| May I write a comment or commit in Indonesian? | No. English everywhere except the text users read                         |
| May I rename an Indonesian key?                | Yes, if only this repository uses it. No, if it is stored or shared       |
| Must I translate old code?                     | Only the part you touch, and never the Git history                        |
| How do I name a branch?                        | `fix/sign-in-limit`                                                       |
| What goes into a pull request?                 | What, Why, Checked, Risk                                                  |
| When do I open an issue?                       | When it is not solved the same day                                        |
| Who approves?                                  | Nobody else needs to while one developer works here. The checks must pass |
