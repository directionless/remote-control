# Remote Control

I needed an IR remote for my television, and while I can find the IR code files, I could not find any simple interfaces to use it. It was a very cumbersome experience. This is an LLM coded javascript site, designed to create a skeuomorphic remote control for any IR file, use Web Serial to connect to a Flipper Zero, and act like a remote. Enjoy!

----

> [!NOTE]
> This project, code and documentation alike, was generated with an LLM.
> It has been tested only as far as the LLM says.
> Caveat emptor: check it yourself before you rely on it.


[**Open Relay on GitHub Pages**](https://directionless.github.io/remote-control/) in desktop Chrome or Edge.

Relay turns Flipper Zero IR files into an interactive remote. Preview commands in your browser or connect a Flipper Zero over USB to send them. No installation required.

## Use

1. Open a local .ir file, or choose **Open URL**. Use **Browse Flipper-IRDB** to find an individual file and paste its GitHub page address. Direct HTTPS links also work when the host allows cross-origin requests.
2. In preview, click any key to inspect the Flipper command. Hover to see the original name.
3. Close qFlipper and any serial terminal. Connect the Flipper with a USB data cable, leave it idle at the home screen and select **Connect Flipper Zero**. Choose the Flipper USB serial port.
4. Point its IR window at the receiver. In live mode each click sends one command. Start with Info. A returned CLI prompt cannot confirm reception by the TV. Disconnect to return to preview.

Arrow keys navigate, Return selects, Escape goes back, M mutes and digits select channels where available. Return activates a keyboard-focused button. Commands do not repeat on hold. Wait for the current command to finish before sending another.

If the picker is empty, check the cable and USB mode. The picker filters for the standard Flipper USB serial IDs (0483/5740). Firmware with a different prompt or USB identity may need changes. Files over 1 MB are refused. Relay will not run inside another site's frame. Long raw signals can exceed firmware limits. Raw duty cycles are rounded to integer percentages.

## Recent remotes

Relay saves the last five successfully opened remotes as file names and contents in browser local storage. Reloading restores the latest snapshot. Open a URL again to fetch updates. Clear history removes saved snapshots and leaves the active remote on screen until reload. Storage is separate between localhost and Pages. Avoid loading sensitive files on shared browsers.

## Run locally with Python (optional)

From the repository directory, run

    python3 -m http.server 8917 --bind 127.0.0.1

Open http://127.0.0.1:8917 in desktop Chrome or Edge on macOS. Keep the server running. Opening index.html directly can block module loading.

## Deploy to GitHub Pages

In the repository, open **Settings → Pages → Build and deployment** and select **GitHub Actions** as the source. Push this project to main or manually run **Test and publish Relay** on main from the Actions tab. The deployment job reports the site URL. All asset paths are relative so a project subdirectory works.

Pull requests run tests and stage the static files without deploying. A successful main push or manual main run uploads only the listed web assets and license, then deploys through the github-pages environment. Update the SITE_FILES list in the Makefile when adding runtime files.

## Development

On macOS, install development tools with `brew install node actionlint zizmor`. Run `make hooks` once per clone to enable the tracked pre-commit hook. It checks staged whitespace and runs `make check` on a temporary copy of the index. CI runs the same JavaScript syntax checks, workflow audits and tests. Use `make test` for the Node tests alone, including simulated serial streams. Run `make site` to stage the Pages files in `_site/`.

- remote.mjs parses parsed and raw records. Name aliases and group slots infer a layout. Four cardinal directions enable the pad. Diagonals and OK appear when supplied. Duplicate and unrecognized keys remain in the last group.
- app.mjs builds the DOM and handles keyboard and connection state. To add another transmitter, provide async connect(), send(signal) and close() methods and wire its chooser into the connection handler. The preview currently uses Flipper syntax.
- flipper.mjs formats commands and waits for the shell prompt. See the [firmware CLI](https://github.com/flipperdevices/flipperzero-firmware/blob/dev/applications/main/infrared/infrared_cli.c).

## License

Relay is available under the [MIT License](LICENSE). Compatibility with individual TVs and physical USB transmission remain unverified.
