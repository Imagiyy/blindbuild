# Third-party notices

Blind Build is built on the open-source software, services and data listed below. We thank their authors. Each component stays under its own licence; the full licence texts ship inside each package in `node_modules/` after `npm install`.

## Services and platform features

| What                                                  | Used for                                            | Notes                                                                                        |
| ----------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Web Speech API (browser)                              | Speech-to-text for each player, on their own device | In Chrome, audio is processed by Google's speech service. Stated on the in-app privacy page. |
| WebRTC (browser)                                      | Peer-to-peer voice between the two players          | Audio never passes through our server.                                                       |
| Google public STUN server (`stun.l.google.com:19302`) | Helps the two browsers find each other for voice    | Default; configurable via `STUN_URLS`.                                                       |
| Google Fonts: Fredoka and Inter                       | Interface typefaces                                 | SIL Open Font License 1.1.                                                                   |
| Anthropic API (optional, off by default)              | Optional rewording of feedback text                 | Template feedback is the default; no AI is used for scoring.                                 |
| Ollama (optional, not bundled)                        | Optional local model for feedback wording           | Not included or downloaded by the app.                                                       |
| Render                                                | Free hosting blueprint (`render.yaml`)              | Optional deployment target.                                                                  |

## Data and research cited in the submission

| Source                                                             | Used for                                                          |
| ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| EF English Proficiency Index 2026, Vietnam fact sheet (ef.com)     | Vietnam's reading (532), writing (548) and listening (440) scores |
| Grand View Research, Asia Pacific online language learning outlook | Market size in the pitch deck                                     |
| IMARC Group, Vietnam digital English language learning market      | Market size in the pitch deck                                     |
| VUS (vus.edu.vn)                                                   | Campus count of one Vietnamese English-centre chain               |
| Barrier games (information-gap task)                               | The classic ESL/EFL classroom activity the game is based on       |

## Development tools

Built with TypeScript, Vite, Vitest, Playwright, ESLint and Prettier (all open source, development-only). The solo developer also used AI coding assistants during development: Claude Code (Anthropic) and Google Antigravity. All product decisions, design and the submitted code are the team's own work and responsibility.

The demo video was recorded from the app in Chrome and edited with FFmpeg (LGPL/GPL, used as a standalone tool, not shipped). The voiceover is the developer's own recorded voice. eSpeak NG (GPL, standalone tool, not shipped) was used only offline to time the captions; it is not heard in the final video. No music or stock footage is used.

## Original assets

All 31 furniture and fixture illustrations in `client/src/art/` are original vector art drawn in code for this project. Scenes in `shared/src/scenes/` are original.

## Open-source runtime dependencies (142 packages)

Generated from `npm ls --omit=dev --all` on 2026-12-27. Licence counts: MIT 128, ISC 9, Apache-2.0 2, BSD-2-Clause 1, Unlicense 1, BSD-3-Clause 1. No copyleft (GPL/AGPL) licences.

| Package                      | Version | Licence      |
| ---------------------------- | ------- | ------------ |
| @anthropic-ai/sdk            | 1.25.0  | Apache-2.0   |
| @babel/runtime               | 7.29.20 | MIT          |
| @opentelemetry/api           | 1.10.0  | Apache-2.0   |
| @socket.io/component-emitter | 3.1.2   | MIT          |
| @stablelib/base64            | 1.0.1   | MIT          |
| @types/cors                  | 2.8.19  | MIT          |
| @types/node                  | 22.20.8 | MIT          |
| @types/prop-types            | 15.7.15 | MIT          |
| @types/react                 | 18.3.33 | MIT          |
| @types/ws                    | 8.18.2  | MIT          |
| accepts                      | 1.3.9   | MIT          |
| ansi-regex                   | 5.0.1   | MIT          |
| ansi-styles                  | 4.3.0   | MIT          |
| array-flatten                | 1.1.1   | MIT          |
| better-sqlite3               | 13.2.0  | MIT          |
| body-parser                  | 1.20.9  | MIT          |
| bytes                        | 3.1.2   | MIT          |
| call-bind-apply-helpers      | 1.0.2   | MIT          |
| call-bound                   | 1.0.4   | MIT          |
| camelcase                    | 5.3.1   | MIT          |
| cliui                        | 6.0.0   | ISC          |
| color-convert                | 2.0.1   | MIT          |
| color-name                   | 1.1.4   | MIT          |
| content-disposition          | 0.5.4   | MIT          |
| content-type                 | 1.0.5   | MIT          |
| cookie                       | 0.7.2   | MIT          |
| cookie                       | 1.1.1   | MIT          |
| cookie-signature             | 1.0.7   | MIT          |
| cors                         | 2.8.6   | MIT          |
| csstype                      | 3.2.4   | MIT          |
| debug                        | 2.6.9   | MIT          |
| debug                        | 4.4.3   | MIT          |
| decamelize                   | 1.2.0   | MIT          |
| depd                         | 2.0.0   | MIT          |
| destroy                      | 1.2.0   | MIT          |
| dijkstrajs                   | 1.0.3   | MIT          |
| dotenv                       | 16.6.1  | BSD-2-Clause |
| dunder-proto                 | 1.0.1   | MIT          |
| ee-first                     | 1.1.1   | MIT          |
| emoji-regex                  | 8.0.0   | MIT          |
| encodeurl                    | 2.0.3   | MIT          |
| engine.io                    | 6.6.13  | MIT          |
| engine.io-client             | 6.6.9   | MIT          |
| engine.io-parser             | 5.2.3   | MIT          |
| es-define-property           | 1.0.1   | MIT          |
| es-errors                    | 1.3.0   | MIT          |
| es-object-atoms              | 1.1.2   | MIT          |
| escape-html                  | 1.0.3   | MIT          |
| etag                         | 1.8.1   | MIT          |
| express                      | 4.22.3  | MIT          |
| fast-sha256                  | 1.3.0   | Unlicense    |
| finalhandler                 | 1.3.2   | MIT          |
| find-up                      | 4.1.0   | MIT          |
| forwarded                    | 0.2.0   | MIT          |
| framer-motion                | 15.0.3  | MIT          |
| fresh                        | 0.5.2   | MIT          |
| function-bind                | 1.1.2   | MIT          |
| get-caller-file              | 2.0.5   | ISC          |
| get-intrinsic                | 1.3.0   | MIT          |
| get-proto                    | 1.0.1   | MIT          |
| gopd                         | 1.2.0   | MIT          |
| has-symbols                  | 1.1.0   | MIT          |
| hasown                       | 2.0.4   | MIT          |
| http-errors                  | 2.0.1   | MIT          |
| iconv-lite                   | 0.4.24  | MIT          |
| inherits                     | 2.0.4   | ISC          |
| ipaddr.js                    | 1.9.1   | MIT          |
| is-fullwidth-code-point      | 3.0.0   | MIT          |
| js-tokens                    | 4.0.0   | MIT          |
| json-schema-to-ts            | 3.1.1   | MIT          |
| locate-path                  | 5.0.0   | MIT          |
| loose-envify                 | 1.4.0   | MIT          |
| math-intrinsics              | 1.1.0   | MIT          |
| media-typer                  | 0.3.0   | MIT          |
| merge-descriptors            | 1.0.3   | MIT          |
| methods                      | 1.1.2   | MIT          |
| mime                         | 1.6.0   | MIT          |
| mime-db                      | 1.52.0  | MIT          |
| mime-types                   | 2.1.35  | MIT          |
| motion-dom                   | 15.0.3  | MIT          |
| motion-utils                 | 15.0.0  | MIT          |
| ms                           | 2.0.0   | MIT          |
| ms                           | 2.1.3   | MIT          |
| negotiator                   | 0.6.5   | MIT          |
| node-addon-api               | 8.9.2   | MIT          |
| object-assign                | 4.1.1   | MIT          |
| object-inspect               | 1.14.0  | MIT          |
| on-finished                  | 2.4.2   | MIT          |
| p-limit                      | 2.3.0   | MIT          |
| p-locate                     | 4.1.0   | MIT          |
| p-try                        | 2.2.0   | MIT          |
| parseurl                     | 1.3.3   | MIT          |
| path-exists                  | 4.0.0   | MIT          |
| path-to-regexp               | 0.1.13  | MIT          |
| pngjs                        | 5.0.0   | MIT          |
| proxy-addr                   | 2.0.8   | MIT          |
| qrcode                       | 1.5.4   | MIT          |
| qs                           | 6.16.3  | BSD-3-Clause |
| range-parser                 | 1.2.1   | MIT          |
| raw-body                     | 2.5.3   | MIT          |
| react                        | 18.3.1  | MIT          |
| react-dom                    | 18.3.1  | MIT          |
| react-router                 | 7.18.8  | MIT          |
| react-router-dom             | 7.18.8  | MIT          |
| require-directory            | 2.1.1   | MIT          |
| require-main-filename        | 2.0.0   | ISC          |
| safe-buffer                  | 5.2.1   | MIT          |
| safer-buffer                 | 2.1.2   | MIT          |
| scheduler                    | 0.23.2  | MIT          |
| send                         | 0.19.2  | MIT          |
| serve-static                 | 1.16.3  | MIT          |
| set-blocking                 | 2.0.0   | ISC          |
| set-cookie-parser            | 2.7.3   | MIT          |
| setprototypeof               | 1.2.0   | ISC          |
| side-channel                 | 1.1.1   | MIT          |
| side-channel-list            | 1.0.1   | MIT          |
| side-channel-map             | 1.0.1   | MIT          |
| side-channel-weakmap         | 1.0.2   | MIT          |
| socket.io                    | 4.8.4   | MIT          |
| socket.io-adapter            | 2.5.9   | MIT          |
| socket.io-client             | 4.8.4   | MIT          |
| socket.io-parser             | 4.2.8   | MIT          |
| standardwebhooks             | 1.3.0   | MIT          |
| statuses                     | 2.0.2   | MIT          |
| string-width                 | 4.2.3   | MIT          |
| strip-ansi                   | 6.0.1   | MIT          |
| toidentifier                 | 1.0.1   | MIT          |
| ts-algebra                   | 2.0.0   | MIT          |
| type-is                      | 1.6.18  | MIT          |
| undici-types                 | 6.21.0  | MIT          |
| unpipe                       | 1.0.0   | MIT          |
| utils-merge                  | 1.0.1   | MIT          |
| vary                         | 1.1.2   | MIT          |
| which-module                 | 2.0.1   | ISC          |
| wrap-ansi                    | 6.2.0   | MIT          |
| ws                           | 8.23.4  | MIT          |
| xmlhttprequest-ssl           | 2.1.3   | MIT          |
| y18n                         | 4.0.3   | ISC          |
| yargs                        | 15.4.1  | MIT          |
| yargs-parser                 | 18.1.3  | ISC          |
| zod                          | 4.6.7   | MIT          |
| zustand                      | 5.1.1   | MIT          |
