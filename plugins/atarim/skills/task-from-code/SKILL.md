---
name: task-from-code
description: Create an Atarim task on the site this repo builds, about a piece of code - a file and lines, a TODO, or something found while working - so the team or client can see and discuss it in Atarim. Use when the user asks to raise, log, flag, or create an Atarim task or ticket for something in the code.
argument-hint: "<what the task is about> [file:lines]"
---

# Create an Atarim task from code

1. **Find the site** the same way the tasks skill does: `atarim.sites` first, then `sites-list-by-repo` with this repo's remotes. If there's no site, offer the link-site skill and stop.
2. **Pick the page.** List the site's pages with `pages-list`. If the code renders a known route, use its page. Otherwise ask, and suggest the home page. `tasks-create` needs a `page_uuid` even for a general task.
3. **Write the task:**
   - `title`: one line saying what needs doing, in the reader's terms.
   - `task_content`: why it matters, the file path and line range, and the relevant code in a `<pre><code>` block. HTML-escape the code (`&lt;`, `&gt;`, `&amp;`). Keep it short.
   - `type: general`. Pin to an element only when the user gives one.
4. **Ask who should see it** before creating: everyone on the site, or the team only (`internal: true`). Code details usually belong to the team. Also ask about priority if the user didn't give one.
5. **Create it** with `tasks-create`, then give the user the task UUID and an app link from `build-app-link` (`page: collaborate`, with `site_uuid`, `page_uuid` and `task_uuid`).
