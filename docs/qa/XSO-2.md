# QA plan: XSO-2 — Read and try a machine at a glance: Flow view, Input tab, Key-value context

## Instance

- N: 9 (`./stack status --instance auto`'s first line in the worktree)
- URLs: web app `http://127.0.0.1:23176`
- Start: `./stack start --instance auto --kind issue`
- Login: none on loopback

Window: 1440 px wide or more. In every address below, `<JOB>` is
`http://127.0.0.1:23176/local/qa-xso-2/job/main.ts`. "Controls" is the panel at the right end, with the Actor select, the
event buttons (DONE, FAIL, CANCEL…), Back and Reset.

**Follow the order.** While values are typed in Input and not started with, a reload or a new address makes the browser
ask "Leave site?", which can block an automated browser. No step opens an address in that state; if one was skipped, press
"Start with the machine's defaults" on the Input tab first.

## Setup

1. In the worktree's root: `rm -rf local-projects/qa-xso-2`, then `cp -r docs/qa/XSO-2-projects local-projects/qa-xso-2`.
   `ls local-projects/qa-xso-2` prints `job`, `not-json`, `plain`. (`local-projects/` is the instance's own Local folder,
   not in git.)
2. Open `<JOB>?tab=input`. The language select at the top right reads "English" (else choose English there).
3. If the button "Start with the machine's defaults" is enabled, press it. The line over the form reads "Started with the
   machine's defaults".

## Steps

| # | Do | Expect | Evidence | Touches |
| -- | -- | -- | -- | -- |
| 1 | open `<JOB>?tab=graph` | the toggle reads "Linear", "Flow", "Statechart", with Linear pressed | screenshot, console | `src/views/machines/playground-tabs/GraphTab.tsx` |
| 2 | click "Flow" in the toggle | the address has `view=flow`; the text over the drawing reads "Now: planning · round 0" | screenshot | `src/views/machines/flow/**` |
| 3 | look at the card "planning" | it says "Agent", "Now", "Planner", a chip "opus · high", "3 to 6 questions", "Reads the topic and asks the questions", "round 0" | screenshot | `src/views/machines/flow/**` |
| 4 | look at the card "writing" (scroll the drawing sideways) | it says "Writer" and "opus · high", and no "→" line (its `gives` throws); no "round" line | screenshot | `src/views/machines/flow/**` |
| 5 | click the chip "opus · high" on "planning" | nothing changes: it still reads "Now: planning · round 0" | screenshot | `src/views/machines/flow/**` |
| 6 | click DONE in the controls | "Now: planReady"; "planning" has a check mark; the arrow "questions" is green and thicker | screenshot | `src/views/machines/flow/**`, `src/views/machines/runtime-v1/session.ts` |
| 7 | in the drawing, click the words "approved" between "planReady" and "writing" | "Now: writing" | screenshot | `src/views/machines/flow/**` |
| 8 | click FAIL in the controls | "Now: needsYou"; under "Off the main path", the card "needsYou" has a red letter A and says "Now"; beside it "the agent failed from planning, writing" and "try again back to planning" | screenshot | `src/views/machines/flow/**` |
| 9 | click "4 more transitions: inside a card, or staying where they are" | a list opens with "planning" and "writing", each with "done stays" and "fail stays" | screenshot | `src/views/machines/flow/**` |
| 10 | click the toolbar button "Wrap the main path into rows" | the address has `wrap=1`; the cards stand in several rows, and no line crosses a card or any words | screenshot | `src/views/machines/flow/flowLayout.ts` |
| 11 | click "Collapse the sidebar" at the bottom of the controls | the pane is wider and the first row holds more cards than before; no line crosses a card or any words | screenshot | `src/views/machines/flow/flowLayout.ts` |
| 12 | click "Expand the sidebar", then "Wrap the main path into rows" again | the main path is one line again | screenshot | `src/views/machines/flow/**` |
| 13 | open `http://127.0.0.1:23176/local/qa-xso-2/plain/main.ts?tab=graph&view=flow` | three cards, once each: "first", "second", "third"; the words "next" twice and "back" once | screenshot, console | `src/views/machines/flow/**` |
| 14 | open `http://127.0.0.1:23176/examples/basics/starter/main.ts?tab=graph&view=flow` | cards "Initial state", "Another state", "Parent state"; inside the last, "Child state" and "Another child state"; under the drawing "1 more transition: inside a card, or staying where it is" | screenshot, console | `src/views/machines/flow/**` |
| 15 | open `http://127.0.0.1:23176/local/qa-xso-2/plain/main.ts?tab=input` | the tabs are Code, Graph, Map, Status, Context, Snapshot (no Input), and Code is open | screenshot | `src/views/machines/runtime-v2/RuntimeV2Main.tsx` |
| 16 | open `<JOB>?tab=input` | the Input tab is right after Code; Topic is "Maps", Extra rounds is 1 with "0 to 5" under it | screenshot, console | `src/views/machines/input/**` |
| 17 | look at the rest of the form | "Site" has "Not checked here: format."; "Hints" has "as JSON"; "Roles" is one table: rows Planner and Writer, columns Model and Effort | screenshot | `src/views/machines/input/**` |
| 18 | replace Topic with `Trains` | the line over the form reads "Started with the machine's defaults; your edits aren't in it yet" | screenshot | `src/views/machines/input/**` |
| 19 | choose "Hebrew" in the language select at the top right | a dialog "Switch language?" opens, with "Stay" and "Switch" | screenshot | `src/views/machines/runtime-v2/RuntimeV2Main.tsx`, `src/views/machines/input/useInput.ts` |
| 20 | click "Stay" | the page is still in English and Topic is still "Trains" | screenshot | `src/views/machines/runtime-v2/RuntimeV2Main.tsx` |
| 21 | type `[{"a":1}]` in Hints, set Extra rounds to `9`, click "Start again with this input" | "Not started: 1 field needs another look." and, under Extra rounds, "It must be 5 or less." | screenshot | `src/views/machines/input/**` |
| 22 | set Extra rounds to `02`, click "Start again with this input" | "Started with 3 values of yours" with nothing after it; beside the buttons "Started again with your values"; Input is still the open tab | screenshot | `src/views/machines/input/useInput.ts` |
| 23 | look at Extra rounds, Hints and the Input tab's name | Extra rounds reads 2; Hints is laid out over several lines; the tab has a dot | screenshot | `src/views/machines/input/useInput.ts` |
| 24 | choose "Hebrew" in the language select | no dialog: the page is in Hebrew at once, laid out right to left, its address starting `/he/`; the machine's own words (Topic, Planner, opus) are as written | screenshot, console | `src/views/machines/input/**`, `src/locales/he.ts` |
| 25 | choose "אנגלית" (English) in the language select | the page is in English; Topic is "Trains" and "Started with 3 values of yours" | screenshot | `src/views/machines/input/**` |
| 26 | reload the page | no question from the browser; Topic is "Trains" and "Started with 3 values of yours" | screenshot | `src/views/machines/runtime-v2/storage.ts` |
| 27 | click DONE, then Back in the controls, then the Context tab | the row "topic" reads "Trains" | screenshot | `src/views/machines/input/**` |
| 28 | click DONE, then Reset in the controls | the row "topic" still reads "Trains" | screenshot | `src/views/machines/input/**` |
| 29 | in the worktree's root run `sed -i 's/maximum: 5/maximum: 1/' local-projects/qa-xso-2/job/main.ts`, and look at the page (don't reload) | a notice: "Your values no longer fit the machine and were dropped: see Input" | screenshot | `src/views/machines/input/**` |
| 30 | click the Input tab | "Your values no longer fit", and in its list "Extra rounds: It must be 1 or less."; Topic is "Maps" | screenshot | `src/views/machines/input/**` |
| 31 | run `cp docs/qa/XSO-2-projects/job/main.ts local-projects/qa-xso-2/job/main.ts`, wait 2 seconds, set Topic to `Boats`, click "Start again with this input" | "Started with 1 value of yours" | screenshot | `src/views/machines/input/**` |
| 32 | click "Start with the machine's defaults" | Topic is "Maps", "Started with the machine's defaults", "Started again with the machine's defaults"; the tab has no dot | screenshot | `src/views/machines/input/**` |
| 33 | open `<JOB>?tab=context` | the inner tab "Key-value" is open; "As it started."; rows in this order: topic, extraRounds, roles, rounds, brief | screenshot, console | `src/views/machines/playground-tabs/ContextTab.tsx`, `src/views/machines/playground-tabs/ValueTree.tsx` |
| 34 | click the key "roles" | the rows "planner" and "writer" open under it | screenshot | `src/views/machines/playground-tabs/ValueTree.tsx` |
| 35 | with the Tab key move to "planner" and press Enter | its rows "model" (opus) and "effort" (high) open | screenshot | `src/views/machines/playground-tabs/ValueTree.tsx` |
| 36 | click "Show all (399 more characters)" at "brief" | the whole text shows, with "Show less" after it | screenshot | `src/views/machines/playground-tabs/ValueTree.tsx` |
| 37 | click DONE, then CHANGE in the controls | "Changed with the last event: rounds"; the row "rounds" is 1 and marked "changed"; "roles" and "planner" are still open | screenshot | `src/views/machines/playground-tabs/**`, `src/views/machines/runtime-v1/session.ts` |
| 38 | click DONE, then APPROVE in the controls | "Changed with the last event: last"; a row "last" is "approved" and marked "new" | screenshot | `src/views/machines/playground-tabs/**` |
| 39 | click Back, then Reset, then the Status tab, then the Context tab | "roles" and "planner" are still open | screenshot | `src/views/machines/runtime-v2/RuntimeV2Main.tsx` |
| 40 | choose "agent" in the Actor select | rows "task" (read) and "log" (1 item), "log" closed | screenshot | `src/views/machines/runtime-v2/RuntimeV2Main.tsx` |
| 41 | choose "job (root)" in the Actor select | "roles" and "planner" are open, as they were left | screenshot | `src/views/machines/runtime-v2/RuntimeV2Main.tsx` |
| 42 | click the inner tab "JSON" | the address has `context=json`; the context as JSON, with a button "Copy as JSON" | screenshot | `src/views/machines/playground-tabs/ContextTab.tsx` |
| 43 | open `http://127.0.0.1:23176/local/qa-xso-2/plain/main.ts?tab=context` | "This actor has no context: its machine keeps nothing while it runs." | screenshot | `src/views/machines/playground-tabs/ContextTab.tsx` |
| 44 | open `http://127.0.0.1:23176/local/qa-xso-2/not-json/main.ts?tab=context&context=json` | "This context can't be written as JSON" | screenshot | `src/views/machines/playground-tabs/ContextTab.tsx` |
| 45 | click the inner tab "Key-value" | rows "name" (big) and "amount" (10n) | screenshot | `src/views/machines/playground-tabs/**` |
| 46 | open `http://127.0.0.1:23176/he/local/qa-xso-2/job/main.ts?tab=graph&view=flow` | the page is right to left, "עכשיו: planning · round 0"; the drawing itself runs left to right, its states' names as written | screenshot, console | `src/views/machines/flow/**`, `src/locales/he.ts` |
| 47 | click the tab "הקשר" | the inner tabs "מפתח־ערך" and "JSON"; "כפי שהתחיל."; the keys (topic, roles…) as written | screenshot | `src/locales/he.ts` |
| 48 | choose "אנגלית" in the language select, then in the worktree's root run `rm -rf local-projects/qa-xso-2` | the page is in English; the folder is gone from the sidebar's Local folder | screenshot | |

## Coverage

| Done when | Steps |
| -- | -- |
| The Graph tab's toggle has Flow beside Linear and Statechart; ?view=flow opens it, and Linear stays the default. | 1, 2, 13 |
| A state with meta.flow shows its who, role, model (a chip that is no button), gives, and, while the machine is in it, progress. A function there gets the actor's snapshot; one that throws, or gives no words, shows nothing. | 3, 4, 5 |
| A machine with neither meta.flow nor descriptions still has every state once and every transition: each shipped example does. What has no place in the drawing is counted under it and listed by state. | 9, 13, 14; every shipped example: `src/views/machines/flow/flowModel.test.ts` |
| The current card says Now, visited ones are marked, the transitions taken are drawn as taken, loops and states only passed through included. An arrow's words send its event when the machine takes it now. | 6, 7, 8; loops and states only passed through: `src/views/machines/flow/flowModel.test.ts` |
| "Wrap the main path into rows" switches one line and rows, is kept in the address (?wrap=1), and the rows follow the pane as it is resized. No line runs over a card, another line or words, in either. | 10, 11, 12; every width: `src/views/machines/flow/flowLayout.test.ts` |
| The Input tab is there only for a machine with meta.input. Without it ?tab=input opens Code and the machine starts with no input, as before. | 15, 16; no input: `src/views/machines/input/InputTab.test.tsx` |
| The form starts with the schema's defaults. Objects of a like shape side by side (the roles) are one table; what no field can hold is edited as JSON; a keyword that isn't checked is named at its field. | 16, 17 |
| "Start again with this input" checks every value: a wrong one is said at its field and nothing starts. Otherwise the run starts again with the values and the tab stays open. "Start with the machine's defaults" brings the defaults back and restarts. | 21, 22, 23, 32 |
| Back and Reset keep the values. They are remembered per project, through a reload and a move made while the project is open. When they no longer fit a changed schema they are dropped, and it says so on any tab and which in Input. | 26, 27, 28, 29, 30; per project and a move: `src/views/machines/input/InputTab.test.tsx` |
| The tab is marked, in words too, while the run has the reader's values. | 23, 32; in words: `src/views/machines/input/InputTab.test.tsx` |
| The tab opens on Key-value; ?context=json opens JSON. | 33, 42, 44 |
| Key-value has a row per key in the machine's order. Objects and lists open by their key, from the keyboard too; long texts are trimmed with a button for the rest. | 33, 34, 35, 36 |
| What the last event changed is named over the rows and marked "changed" or "new" on them. What is open stays open through events, Back, Reset and another tab, for each actor. | 37, 38, 39, 40, 41 |
| An actor with no context says so. A context that can't be written as JSON says so in JSON and is still shown in Key-value. | 43, 44, 45 |
| Everything is in English and Hebrew and mirrors; a machine's own words and keys are shown as written. | 24, 46, 47; every key in both: `src/locales/locales.test.ts` |
| yarn test:run, yarn lint and yarn build pass. | none: covered by the commands themselves, run by the executor and by CI |
| Review finding 1: values typed in Input and not started with ask before they are lost, and no longer once either button is pressed. | 19, 20, 22, 24, 26; a reload while they are typed: `src/views/machines/input/InputTab.test.tsx` (`hasUnsavedWork`, which the browser's question hangs on) |
