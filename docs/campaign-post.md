# Wahlkampf-Post (campaign post): status

Merged in #150, behind `APP_FEATURE_CAMPAIGN_POST` · Last updated: 2026-12-15

A separate page for the 2027 elections. Candidates make social media posts in the
campaign layout: their photo, the white logo top left, a magenta banner rotated by
−5° with their quote and name, and an optional "GRÜNE WÄHLEN" speech bubble. The
existing editor and its style sets are unchanged.

## What is built

### For users

- A menu item "Wahlkampf-Post", right after "Bild erstellen", open to everyone.
  The page is at `/images/campaign`.
- **Layout:** form on the left; on large screens the preview stays fixed on the
  right, with the zoom slider, the drag hint and "Bild generieren" below it. On
  small screens the preview follows the photo, and "Bild generieren" sits in a
  bar fixed to the bottom of the screen.
- **Format** (`MCampaignFormat`, logic in `service/campaign/CampaignFormats.js`):
  five tiles, Beitrag 4:5 (1080×1350, default), Insta hoch 3:4 (1080×1440),
  Story 9:16 (1080×1920), Quadrat 1:1 (1080×1080) and Eigenes. Each tile shows
  its ratio. "Welches Format?" opens an overview with the use and pixel size of
  each format.
  - Eigenes: a logarithmic ratio slider from 9:21 to 4:3 that snaps to 9:21,
    9:16, 3:4, 4:5, 1:1 and 4:3, plus width and height inputs.
  - Custom sizes must be 600–4000 px per side, within 9:21 to 4:3. Invalid
    input shows an error, keeps the last valid size and blocks generating.
  - The banner keeps its relative position when the format changes.
- **Photo** is the only background. The file name is shown next to the button.
  It can be dragged and zoomed.
- **Quote:**
  - Set in SanukOT-Regular, justified, with the last line left-aligned.
  - Line breaks are balanced. A line whose word gaps would exceed 4 spaces
    (`BannerText.maxGapFactor`) is left-aligned. The breaks avoid such lines, and
    prefer nearly full ones where long words make them unavoidable. There is no
    automatic hyphenation (decided 2026-12-15), but lines may break after the
    hyphen of a compound (Klima-Initiative) and at soft hyphens (U+00AD).
  - A word wider than the column shrinks the quote as well (down to 75 %).
  - «» are added automatically unless the user typed them.
  - Limited to 180 characters, with a counter inside the field.
- **Text fields** have no labels: each looks like the poster element it fills
  and carries a small tag inside (counter, "Name", "2. Zeile", "Copyright").
  - The text shrinks automatically, down to 75 %, when the banner would not fit.
- **Name and optional second line:** set in SanukBold capitals. Each shrinks
  on its own to fit the width.
  - The name shrinks on one line down to 80 % (`BannerText.nameBreakScale`). If
    it would need to get smaller, it breaks at a space into two balanced lines
    with one shared size, down to 60 % (`minNameScaleTwoLines`). The second name
    line makes room for the bubble. A name without a space stays on one line
    and shrinks down to 40 %.
  - The second line (subline) is limited to 38 characters and never gets smaller
    than about 26 px on a 1080 px image (`BannerText.minSublineScale`).
- **Banner:** grows with the text and can be dragged up and down. It is kept
  between the logo and the bottom edge, and its lower left corner can be lifted
  at most to 1/4 of the image height (`Banner.maxLiftFactor`).
- **Bubble:**
  - One button group: "Ohne", "Grüne wählen", "Votez Vert-e-s" or "Vota Verde".
  - The language is preset from the logo type and can be changed.
  - It follows the banner. The name is narrowed so that it doesn't run into the
    bubble.
- **Photo credit:** optional, drawn horizontally in the top right corner.
- **Preview:**
  - Shows sample text until the user types their own.
  - "Bild generieren" stays disabled until there is a photo, a quote, a name and
    a valid format.
- **Saving is private.** Only the final image is uploaded, with
  `images.private = true`. There is no raw photo upload and no legal form.

### Backend (private images)

- **Migration** `2026_12_08_120000_add_private_to_images_table.php` adds
  `images.private` (boolean, default false).
- **What `private` changes:**
  - Private images are hidden from the gallery (`indexFinal`) and from search
    (`searchFinal`).
  - `ImagePolicy::view` allows only the owner and super admins.
  - `private` can't be set on raw images and can't be changed later.
  - `ImageOriginalRule` allows private finals without an original.
  - Private images still count in the user stats.
- **Tests:** `tests/Feature/Http/Controllers/ImagePrivateTest.php` (15 tests).

### Frontend architecture (reusable parts)

| Part | What it does |
|---|---|
| `OCanvasPreview.vue` | Canvas preview: sizing, dragging, drawing and snapshot. Used by both the editor and the campaign page. |
| `EngineBindingMixin.js` | Declarative store → engine bindings (`engineBindings`). |
| `CanvasStoreMixin.js` + `createCanvasModule()` | One canvas store per page, chosen by namespace (`canvas` or `campaignCanvas`). |
| `SaveProfiles.js` | Save profiles `gallery` and `private`. `OImageDialog` gets a `request` prop instead of reading the store. |
| `BaseImageEngine.js` | Shared engine base. `ImageEngine` (editor) and `CampaignImageEngine` extend it. |
| `misc/TextLayout.js`, `misc/CampaignGeometry.js` | Pure, tested helpers for text and geometry. |
| `service/canvas/campaign/CampaignConstants.js` | All layout factors, calibrated against the reference design to about 1 px. |

Bubble images are in `public/images/bubbles/`: 1000 px wide, about 21 KB each.
They are not in `public/images/campaign/`, because that folder would collide with
the route.

## Verified

- JS tests: 101 passing (`npm test`).
- PHPUnit: 210 tests. The 6 failures are environmental: they need the licensed
  fonts and vector logo templates. `ImagePrivateTest` passes. PHPStan reports no
  errors.
- The production build compiles.
- Manual testing on localhost has started: the page, the preview, the bubble and
  the logo error handling work.

## Not committed (on purpose)

- **Fonts (`*.otf`, now in `.gitignore`).** They go in `storage/app/fonts/`.
  - The campaign page needs `SanukOT-Regular.otf`, which is new, and
    `SanukOT-Bold.otf`.
  - **To do:** re-create `proprietary.tar.gz.enc` with SanukOT-Regular added, and
    make sure the server has the file.
- **Local files:** `.env`, `docker-compose.override.yml` and `SETUP_NOTES.md`.
- **Design sources:** `docs/CDtool_WK_final.jpg` (the reference layout) and
  `docs/Sprechblasen_Wahlkampf/` (the original bubble files). We still need to
  decide whether they belong in the repository.

## Deployment notes

- **Feature flag:** the page and its menu entry are hidden unless
  `APP_FEATURE_CAMPAIGN_POST=true` is set in `.env`. After changing it on the
  server, run `php artisan config:cache` (deploy.sh does that on deploy).
- The quote uses SanukOT-Regular and the subline SanukOT-Light. Both are in
  `proprietary.tar.gz.enc` since 2026-12-09 and must be on the server.

- Run the migration (`deploy.sh -m`).
- `deploy.sh` syncs `storage/app/fonts` and `storage/app/vector_logo_templates`
  with `--delete`. Deploy only from a machine where `proprietary.tar.gz.enc` is
  unpacked, otherwise these files are deleted on the server.
  Use `npx --yes yarn@1.22.22` instead.

## Next steps

1. ~~Alignment of the bubble~~: checked, it stays as it is.
2. ~~Formats and descriptions~~: replaced by the format tiles (see above).
   - Check the FR and EN texts of the new form.
   - Decide whether 3:4 should also be offered in the editor.
3. ~~Testing the download~~: done (all formats, PNG and JPEG, privacy of saved
   posts).

### Open questions and ideas

- A "Meine Wahlkampf-Posts" list, so users can download their private posts
  again later.
- Text details:
  - the justification limit (`maxGapFactor`)
  - hyphenation of long words
- Switch `ABar` to the new `FontLoader`.
- Silence the "Image engine not yet initialized" debug logs, which already
  existed before this work.
