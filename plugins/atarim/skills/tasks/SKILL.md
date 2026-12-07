---
name: tasks
description: List the open Atarim feedback tasks for the site this repo builds, found from atarim.sites or the repo's git remotes. Use when the user asks what feedback, tasks, or issues are open for this site or project, what to work on next, or what reviewers or clients have asked for.
argument-hint: "[filter, e.g. 'high priority', 'assigned to me', 'homepage']"
---

# Open Atarim tasks for this repo

## 1. Find the site

1. Use the `atarim.sites` entries in `.vscode/settings.json` if there are any (the session context may already list them). Get each site's `workspace_id` with `sites-get`.
2. Otherwise run `git remote -v` and call `sites-list-by-repo` with the GitHub, GitLab or Bitbucket repos (`owner/name`, once per provider). Each row has `site_uuid`, `workspace_id` and `open_task_count`.
3. If neither finds a site, say so and offer the link-site skill. Don't guess from names.

## 2. List the tasks

Call `tasks-list` with `workspace_id` and `site_uuid`. Without a `status` it returns completed tasks too, and `status` takes a single value. So, unless the user names a status, make one call each for `open`, `in-progress` and `pending-review`, in parallel. Map the user's filter onto the parameters:

| User says | Parameter |
|---|---|
| a status | `status` |
| high, critical... | `priority` |
| "mine" | `assigned_to_me: true` |
| overdue | `is_overdue: true` |
| a topic or page | `keyword`; a phrase is matched on meaning |

Ask for `per_page: 50`. If `meta` shows more pages, say how many tasks there are in total.

## 3. Show them

Show a compact table: short title, status, priority, page, assignee and task UUID, grouped by page when there are many. Don't print task bodies in full.

Then offer to work through them with the work-on-task skill, either all of them or the ones the user picks. Don't start changing code until they say which.
