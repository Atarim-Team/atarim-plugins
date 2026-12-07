---
name: link-site
description: Link this repository to the Atarim site it builds by writing atarim.sites in .vscode/settings.json, the file the Atarim editor extension also reads. Optionally set the site's code folder in a monorepo and its local dev server. Use when the user asks to link or connect this repo or project to Atarim or to an Atarim site, or to set the dev server or code folder for a site.
argument-hint: "[site name, address or UUID]"
---

# Link this repo to an Atarim site

`atarim.sites` in `.vscode/settings.json` lists the sites this workspace builds. The plugin's other skills and the Atarim VS Code/Cursor extension both read it. Commit it so the whole team shares the link.

```json
"atarim.sites": [
  { "site": "<site UUID>", "name": "Marketing site", "folder": "apps/web", "devServer": "http://localhost:5173" }
]
```

| Key | Required | Meaning |
|---|---|---|
| `site` | yes | The site's UUID |
| `name` | no | Only there to make the file readable |
| `folder` | no | Where the site's code lives, relative to the repo root, in a monorepo. No `..` and no absolute paths. |
| `devServer` | no | The local address the site runs on. It must be localhost, 127.x, or a `.test`, `.local` or `.localhost` host; anything else is ignored. Each developer has their own, so it's fine to leave it out of the shared file. |

## Steps

1. **Find the site.**
   - A UUID: confirm it with `sites-get`.
   - Otherwise, first check `sites-list-by-repo` with this repo's `git remote -v` repos. If a provider link already exists, offer that site.
   - Failing that, search: `workspaces-list`, then `sites-list` in each workspace, matched on name or address.
   - If more than one site matches, ask which. Never pick one silently.
2. **Read `.vscode/settings.json`** if it exists. It may contain comments and trailing commas, so edit it in place with the Edit tool and keep everything else as it is. Create the file if it's missing.
3. **Add or update the site's entry.** There is one entry per site UUID, and an existing entry is updated rather than duplicated.
4. **Optional extras.** Offer a dev server if `package.json` has a `dev`/`start`/`serve` script whose port you can read, and a `folder` if the repo is a monorepo. Only ask about each once.
5. Say what was written, and that committing the file shares the link with the team.

To unlink, remove the site's entry, and remove the `atarim.sites` key if it ends up empty.
