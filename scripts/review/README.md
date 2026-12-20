# Local review desk

Use this optional, single-computer exercise to review the seven institutional Replay examples and 27 Phase III BLOCK studies. Use only fictional inputs. The ordinary calculators and the tab-only control room also work with the service stopped.

## Start a private exercise

From the extracted review folder on Linux, run `bash Start-Review-Desk.sh`. From a checkout or the extracted Local-Desk folder, use the following instead.

```sh
state=$(mktemp -d)
node scripts/review/server.mjs "$state"
```

Tested with Node 22.22.3 (built-in SQLite, which prints an experimental warning) and Python 3.13.13. Python 3.10 or newer is required for strict sequence checks. No package installation, network data or external accounts are needed. Use the printed 127.0.0.1 URL in a browser on this computer. Leave the terminal running. Ctrl+C stops it. To resume, run the same command with the original directory. Restarting leaves the clocks and counters intact. An optional port can follow the directory.

Without a directory, the server uses `~/.local/share/blaque-baux/review`. Choose a new owner-only directory outside the application and any web root. Keep the folder, database files, role files and private key out of version control and backups shared with others. The launcher creates a fresh directory each time unless given an existing directory as its argument. The data directory persists after exit.

## Try a review

1. Open Elm with **Elm-analyst.txt**. Choose Cross-currency settlement or load a matching calculator export. Only the study identifier and allowed numeric settings cross to the service on submission. The saved answers are ignored. The service calculates the result and a separate Python implementation checks it. A mismatch blocks submission.
2. Open the same address in a second tab with **Elm-risk.txt**. Check the assumptions, ledger and explanation. Sign the version or reject it. Back in the analyst tab, choose **Check status**. Download the signed receipt. A changed setting requires another submission and approval. Risk can reproduce earlier signed versions without replacing the current one.
3. Request a redacted status as analyst. As risk, grant, decline or withdraw it. **Elm-affiliate.txt** can use a grant once within ten minutes of the request. It conveys approval status only. Study details, portfolio use and training remain unavailable. Revoking analyst access closes open requests. Reinstatement reactivates the same file and leaves sharing closed.
4. Use **Elm-operations.txt** to back up a signed version and open an outage. Risk clears a notice. Operations can post it to this workspace, restore the signed copy and recheck stale sources. No external message is sent. With two approvals, try rolling back to the preceding one. Confirmed erasure removes review versions, approval history and backup. Decision metadata and any previously downloaded files remain.
5. Try an Elm credential against Bay. Each workspace has its own decisions, history and download meter. Use **Check status** to refresh tabs. Reloading signs out. Close tabs and secure or dispose of the private folder after the exercise.

## Interpret the controls

A workspace allows three analyst downloads total. Rechecking an illustration after 15 minutes does not extend the 60-minute data rights. Retention ends 120 minutes after workspace creation. Sweeps run on start, on requests and every 15 seconds while running. No erasure process runs with the service stopped. Recovery requires a backup no more than ten minutes old at failure and restoration within 30 minutes. These are example thresholds. The backup is a separate SQLite file on the same host. An outage drops the active review pointers, leaving the independent signed archive and backup available to the service. The application keeps reads paused until a valid restore. The exercise does not measure disaster recovery on another host.

The service accepts JSON on the loopback endpoint `POST /api/review` with a bearer role credential and a maximum payload of 8,192 bytes. The server selects the tenant, role, clock and allowable actions from local state. A supplied workspace must match. The three static resources and the public key are the only GET routes. A person with the private directory controls all roles, the signing key and database. This demonstrates application controls, with no independent identity provider, tamper-proof storage, administrator separation or remote deployment. Never use this with client data.

## Verify a receipt

From this release's Local-Desk folder or repository root, provide the downloaded JSON and the public key retained separately from the original workspace.

```sh
node scripts/review/calculate.mjs /path/to/receipt.json /path/to/review.pub
node --test tests/review/store.test.mjs
```

The verifier checks the Ed25519 signature and reconstructs the recorded study with the matching JavaScript release. A valid historical signature does not convey current rights. The running desk also checks signed calculations with Python on approval, retrieval and recovery. For the browser test, install Playwright and use local Chrome on a test machine, then run `node tests/review/browser.cjs` with the offline review directory as its optional argument. The test creates temporary credentials and deletes them on exit.
