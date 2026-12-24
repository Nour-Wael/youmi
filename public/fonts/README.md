# Self-Hosted Fonts Directory (`/public/fonts`)

YOUMI currently loads **Quicksand** and **Caveat** from Google Fonts so the planner renders cleanly right away.

If you ever want to switch to 100% self-hosted fonts:

1. Place your licensed `.woff2` files inside this directory (`public/fonts/`).
   No font filenames are assumed—use the exact names of the files you add.
2. Uncomment and update the `@font-face` declarations inside `src/index.css` so each `src: url('/fonts/...')` points to your actual `.woff2` files.
3. Optionally remove the Google Fonts `<link>` tags from `index.html`.
