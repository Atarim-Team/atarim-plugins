---
name: work-on-task
description: Work on one or more Atarim feedback tasks in this codebase - read the task and its comment thread, check this repo builds the site, make the change, then comment on the task and set it to pending-review. Use when the user gives an Atarim task UUID or an Atarim link (app.atarim.io/...), or asks to fix, do, or check Atarim feedback.
argument-hint: <task UUID or Atarim link> [more...]
---

# Work on an Atarim task

Reviewers leave Atarim tasks on a live page, often pinned to an element. Each task has a status (open, in-progress, pending-review, complete), a comment thread, and sometimes a screenshot.

## 1. Read the task

- For an Atarim link, get the task UUID with `get-resource-ids-from-app-link`.
- Read the task with `tasks-get` and its thread with `comments-list`. If anything is marked truncated, read it in full with `tasks-get-content` or `comments-get-content`.
- Notes are internal team comments, and the later comments in a thread can override the task text. Act on the thread as it stands now.
- If the task is already pending-review, check whether the change is done before making another.

## 2. Check this repo builds the site

Work out where the task site's code lives before you edit anything:

1. **Linked here.** The site is in `atarim.sites` in `.vscode/settings.json` (the session context may already list them). Work here, inside the entry's `folder` if it has one.
2. **Linked repo is open.** Run `git remote -v`, then call `sites-list-by-repo` with those repos (`owner/name`; the provider is github, gitlab or bitbucket). If it returns the task's site, work here.
3. **Linked elsewhere.** If the site is linked to a different repo, don't edit this one. Tell the user which repo the task belongs to.
4. **Not linked.** Find the page and element in the source by their visible text, classes and IDs. If you can't find them, stop and tell the user. Don't edit code that only looks similar. Once it is confirmed, offer the link-site skill so next time is quicker.

## 3. Make the change

- The element path is a CSS path in the rendered page. Classes the build generates won't appear in the source, so search for stable text, IDs and component names.
- If the site has a `devServer` in `atarim.sites`, check the change there when the user asks you to.
- Make the smallest change that does what the task asks, and leave unrelated code alone.

## 4. Report back

- Post one short comment with `comments-create`: what you changed and how the reviewer can check it. It is public by default. Use `is_note: true` for anything only the team should see, such as file paths or internals a client doesn't need.
- Set the status to `pending-review` with `tasks-update-status`. Completing a task is the reviewer's call, not yours.
- If the task is unclear or can't be done here, comment saying why and leave the status alone.
- If you commit, end the message with a trailer per task it covers:

  ```
  Atarim-Task: <task UUID>
  ```

  When you push, the plugin finds these trailers and tells you which tasks to note the commits on.

## Several tasks

Work through them one at a time, in the order given. Report on each task before you move to the next, so the reviewer can follow along. At the end, list what changed for each task.
