# Digifiz Remote release files

This branch holds only the released firmware files for Digifiz Remote, one folder per version. The source is on the `main` and `remote-v1.0.24` branches. Keeping the files here keeps those branches free of binaries, so they can be offered upstream as pull requests.

The files are the same ones published in the [GitHub releases](https://github.com/JasonProjects912/DigifizReplica/releases). The `publish_remote_releases` workflow reads them from this branch.

| Folder | Version | Layouts | Source tags |
| --- | --- | --- | --- |
| [1.5.1/](1.5.1/) | 1.5.1 (built December 31, 2026): 1.5.0 with settings that stick and a storage readout | 4 MB and 8 MB, from one source, plus stock images to go back | `remote-v1.5.1` |
| [1.5.0/](1.5.0/) | 1.5.0 (built December 30, 2026) | 4 MB and 8 MB, from one source, plus stock images to go back | `remote-v1.5.0` |
| [1.4.1/](1.4.1/) | 1.4.1 (built December 31, 2026): 1.4.0 with settings that stick | 4 MB only, plus the stock image to go back | None: the source is the two patches in the folder |
| [1.4.0/](1.4.0/) | 1.4.0 (rebuilt December 24, 2026) | 4 MB and 8 MB, plus stock images to go back | `remote-v1.4.0`, `remote-v1.4.0-8mb` |
| [1.2.9/](1.2.9/) | 1.2.9 | 4 MB and 8 MB | `remote-v1.2.9`, `remote-v1.2.9-8mb` |
| [1.0/](1.0/) | 1.0 | 4 MB | `remote-v1.0` |

Each folder has `NOTES.md` (the release notes) and `SHA256SUMS.txt`. To check the files, run `sha256sum -c SHA256SUMS.txt` in the folder.

For a new install use 1.5.1: `digifiz-next-remote-1.5.1-4mb.bin` or `digifiz-next-remote-1.5.1-8mb.bin`. Install it from the Remote under Firmware > Choose firmware file. The [install guide](https://github.com/JasonProjects912/DigifizReplica/blob/main/Docs/DigifizRemote/install-firmware.md) has the steps.
