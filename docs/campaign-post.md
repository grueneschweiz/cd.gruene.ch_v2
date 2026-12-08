# Wahlkampf-Post (campaign post): status

Branch: `feat/campaign-post` · Last updated: 2026-12-08

A separate page for the 2027 elections. Candidates make social media posts in the
campaign layout: their photo, the white logo top left, a magenta banner rotated by
−5° with their quote and name, and an optional "GRÜNE WÄHLEN" speech bubble. The
existing editor and its style sets are unchanged.

## What is built

### For users

- A menu item "Wahlkampf-Post", right after "Bild erstellen", open to everyone.
  The page is at `/images/campaign`.
- **Formats:** 1:1 (1080×1080), 4:5 (1080×1350), 3:4 (1080×1440, new) and
  9:16 (1080×1920). The dropdown shows short labels; the pixel size and platforms
  are shown below it.
- **Photo** is the only background. It can be dragged and zoomed.
- **Quote:**
  - Set in SanukOT-Regular, justified, with the last line left-aligned.
  - «» are added automatically unless the user typed them.
  - Limited to 300 characters, with a counter.
  - The text shrinks automatically, down to 75 %, when the banner would not fit.
- **Name and optional second line:** set in SanukBold capitals. Each line shrinks
  on its own to fit the width.
- **Banner:** grows with the text and can be dragged up and down. It is kept
  between the logo and the bottom edge.
- **Bubble:**
  - Can be switched on and off; it is on by default.
  - Languages: "Grüne wählen", "Votez Vert-e-s" or "Vota Verde". The language is
    preset from the logo type and can be changed.
  - It follows the banner. The name is narrowed so that it doesn't run into the
    bubble.
- **Photo credit:** optional, drawn vertically along the left edge.
- **Preview:**
  - Shows sample text until the user types their own.
  - "Bild generieren" stays disabled until there is a photo, a quote and a name.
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

- JS tests: 92 passing (`npm test`).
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

- Run the migration (`deploy.sh -m`).
- `deploy.sh` syncs `storage/app/fonts` with `--delete`. Deploy only from a machine
  that has all the real fonts, otherwise the fonts on the server are deleted.
- `buildassets` calls `yarn`, which the current `node:lts` image doesn't include.
  Use `npx --yes yarn@1.22.22` instead.

## Next steps

1. **Alignment of the bubble.** Check its position against the reference in all
   four formats and all three languages:
   - the overlap with the banner
   - the right and bottom margins
   - the space left for the name
   The factors are in `CampaignConstants.js` (`Bubble`, `BubbleShapes`).
2. **Formats and descriptions.**
   - Review the format list and the texts (labels and the hint line below the
     dropdown) in DE, FR and EN.
   - The UI has no Italian translation (de, fr and en only).
   - Decide whether 3:4 should also be offered in the editor.
3. **Testing the download.**
   - Generate, upload and download in every format. The result must be exactly
     1080 × height.
   - Check the PNG and JPEG output.
   - Check that the post doesn't show up for another user in the gallery or in
     search, and that a direct link returns 403 for them.

### Open questions and ideas

- A "Meine Wahlkampf-Posts" list, so users can download their private posts
  again later.
- Text details:
  - the justification limit (`maxGapFactor`)
  - hyphenation of long words
  - the size of the second line
- Switch `ABar` to the new `FontLoader`.
- Silence the "Image engine not yet initialized" debug logs, which already
  existed before this work.
