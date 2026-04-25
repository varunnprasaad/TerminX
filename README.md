# TerminX

A modern, beginner-friendly cross-platform SSH/SFTP client built with Electron + TypeScript + React.

## Features

- Multiple concurrent SSH sessions in a tabbed interface
- Authentication via password, private key (with passphrase), or SSH agent
- Secure credential storage via OS keychain (DPAPI / macOS Keychain / libsecret)
- Graphical SFTP browser with dual local/remote panes, drag-and-drop transfers, and `chmod` editor
- Command snippets, macro recorder/playback, and searchable command history (FTS5)
- Configurable themes, fonts, scrollback, and keybindings
- Auto-update via GitHub Releases

## Architecture

Three-tier separation enforced by Electron's process model:

- **Main process** (`src/main/`) owns all networking (SSH/SFTP via `ssh2`), the SQLite store, and secret encryption (`safeStorage`).
- **Preload** (`src/preload/index.ts`) exposes a strictly-typed `window.terminx` API via `contextBridge`. Plaintext secrets never leave main.
- **Renderer** (`src/renderer/`) is a React + xterm.js UI. ViewModels (Zustand stores) keep components pure.

Data flow:

```
React UI ──▶ window.terminx ──▶ ipcMain ──▶ services ──▶ ssh2 / SQLite / safeStorage
                                  ▲
                                  └─ events streamed back to the renderer
```

## Project structure

```
src/
  main/        Electron main process (services, IPC, DB)
  preload/     contextBridge surface (typed API for the renderer)
  renderer/    React UI (components, viewmodels, themes, styles)
  shared/      Types, IPC channel constants, zod schemas
tests/
  unit/        Vitest unit tests
  e2e/         Playwright + Electron smoke tests
resources/     Icons & entitlements
```

## Getting started

Prerequisites: Node.js 20+ and npm 10+. On Linux you may need `libsecret` and build tooling for native modules (`build-essential`, `python3`).

```bash
npm install
npm run dev
```

The dev command launches Electron with hot-reload of the renderer.

## Useful scripts

| Command                | Description                            |
| ---------------------- | -------------------------------------- |
| `npm run dev`          | Start Electron in development mode     |
| `npm run typecheck`    | Run TypeScript across main + renderer  |
| `npm run lint`         | ESLint on the source tree              |
| `npm run test`         | Vitest unit tests                      |
| `npm run test:e2e`     | Playwright Electron smoke test         |
| `npm run build`        | Production build (no installer)        |
| `npm run package`      | Build + electron-builder for host OS   |
| `npm run package:win`  | Build a Windows installer (nsis + msi) |
| `npm run package:mac`  | Build a macOS dmg + zip                |
| `npm run package:linux`| Build an AppImage + deb                |

## Packaging

Packaging is driven by [`electron-builder`](https://www.electron.build/) configured in `electron-builder.yml`.

- **Windows**: NSIS installer (`TerminX-Setup-x.y.z.exe`) and MSI. Sign with EV cert by setting `CSC_LINK` and `CSC_KEY_PASSWORD`.
- **macOS**: DMG + ZIP. Set `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID` to enable notarization.
- **Linux**: AppImage and `.deb`. No signing required.

Auto-updates use GitHub Releases as the feed; tag a release as `vX.Y.Z` and CI will publish artifacts. Update `publish.owner` and `publish.repo` in `electron-builder.yml` to match your repository.

## Installation (end users)

- **Windows**: download `TerminX-Setup-x.y.z.exe` and run it. SmartScreen may prompt on unsigned dev builds.
- **macOS**: open the `.dmg` and drag TerminX to `Applications`. For unsigned builds, run `xattr -d com.apple.quarantine /Applications/TerminX.app` after install.
- **Linux**: `chmod +x TerminX-x.y.z.AppImage && ./TerminX-x.y.z.AppImage`, or `sudo dpkg -i terminx_x.y.z_amd64.deb`.

## Security model

- `contextIsolation: true`, `nodeIntegration: false`, strict CSP.
- All IPC payloads validated with `zod` schemas (`src/shared/schemas.ts`).
- Plaintext secrets are confined to the main process and encrypted at rest with Electron's `safeStorage` (OS-keyed). Renderer only sees opaque `authRef` ids.
- SSH agent integration via `SSH_AUTH_SOCK` (Linux/macOS) or the OpenSSH named pipe (`\\.\pipe\openssh-ssh-agent`) on Windows.
- Outbound HTTP is restricted to the auto-update feed; host-key verification is delegated to `ssh2` (with future support for an interactive trust-on-first-use prompt).

## License

MIT — see `LICENSE` (to be added).
