# Thmanyah Local Font Setup

Place your supplied **Thmanyah** font files (`.woff2`, `.woff`, or `.ttf`) in this directory (`public/fonts/thmanyah/`).

No font files are bundled yet — YOUMI will automatically detect and enable **Thmanyah** inside the Journal Font Picker once you:

1. Copy your licensed Thmanyah font files into this folder (`public/fonts/thmanyah/`).
2. Uncomment the `@font-face` declarations inside `src/index.css` and replace the placeholder paths with your **exact** filenames.
3. Keep `font-family: 'Thmanyah';` and reload the app.

Until real files are added here, the Journal Font Picker displays only fonts that are actively loaded and ready (`Noto Sans Arabic`, `Tajawal`, `Cairo`, `Amiri`, `Aref Ruqaa`, `Quicksand`, `Caveat`, `Playfair Display`, `Lora`, `Nunito`, `Kalam`).
