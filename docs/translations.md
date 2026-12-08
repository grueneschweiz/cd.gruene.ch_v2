# Translations

The tool is available in German, French and English. Translations are written directly in this
repository, usually with AI help, and corrected in a pull request when someone disagrees.

## Where the strings live

| What | Files | Placeholders | Plurals |
|---|---|---|---|
| Vue frontend | `resources/js/locales/{en,de,fr}.json` | `{name}` | `One image \| {number} images` |
| Laravel (mails, login and error pages) | `resources/lang/{en,de,fr}/*.php` | `:name` | `trans_choice` syntax |

English is the reference. Every key in `en.json` and in `resources/lang/en/` exists in `de` and
`fr` too, with the same placeholders and the same number of plural forms. The only exception is
`resources/lang/en/validation.php`, Laravel's default messages, for which Laravel falls back to
English.

Two tests check this, and CI runs both:

- `tests/js/locales.test.mjs` (`npm test`)
- `tests/Unit/TranslationsTest.php` (`vendor/bin/phpunit --filter TranslationsTest`)

## Adding or changing a string

1. Add or change the key in English.
2. Add the German and French text in the same commit, following the conventions below. When
   using AI for this, give it this file and the surrounding keys of the locale file, so that it
   uses the same tone and terms.
3. Read the result in the running app: lengths differ a lot between languages, and a label that
   fits in English may not fit in French.
4. Run the tests.

When a key is no longer used, remove it from all three languages.

## Conventions

### German

- Address the user with **"du"** (*Lade ein Foto hoch*, *Deine Nachricht*).
- Swiss spelling: **ss, never ß** (*Grösse*, *Schliessen*, *weiss*).
- Gender-inclusive forms with the gender star where a role is named (*Fotograf\*in*).

### French

- Address the user with **"vous"** (*Veuillez sélectionner*, *Votre message*).
- Inclusive forms as the party uses them: *Vert-e-s*, *sûr-e*, *seul·e*.
- Swiss usage: *Charger une photo*, not *Téléverser une photo*.
- A space before `:`, `?`, `!` and `;`, and inside guillemets: *Format de fichier : PDF*,
  *« … »*. Use a non-breaking space (U+00A0) where a line break would separate the sign from
  the word.
- Use the straight apostrophe `'`, never `´`.

### English

- Sentence case for labels and buttons is preferred (*Create image*), but keep what's already
  there consistent within a screen.

### All languages

- **Party slogans and names on generated images are never translated.** *Grüne wählen*,
  *Votez Vert-e-s* and *Vota Verde* stay as they are in every interface language, because they
  belong to the image, not to the interface. The same goes for the names of logos and groups.
- Product and platform names stay as they are: Instagram, Facebook, TikTok, WhatsApp, LinkedIn,
  X, Mastodon.
- Keep units and formats: `px`, `mm`, `dpi`, `A4`, `F4`, ratios such as `3:4`.

## Fixed terms

Use these terms consistently. If a term needs to change, change it everywhere in the same commit.

| English | German | French |
|---|---|---|
| Gallery | Galerie | Galerie |
| Image | Bild | Image |
| Create image | Bild erstellen | Créer une image |
| Campaign post | Wahlkampf-Post | Post de campagne |
| Logo | Logo | Logo |
| Base logo | Basis-Logo | Logo de base |
| Group | Gruppe | Groupe |
| User | Benutzer | Utilisateur |
| Photo | Foto | Photo |
| Upload photo | Foto hochladen | Charger une photo |
| Speech bubble | Sprechblase | Bulle |
| Quote | Zitat | Citation |
| Download | Herunterladen | Télécharger |
| Delete | Löschen | Supprimer |
| Format | Format | Format |
| Style | Stil | Style |
| Bar | Balken | Barre |
| Background | Hintergrund | Arrière-plan |
| Copyright | Urheberrecht | Droit d'auteur |
| Right of personality | Persönlichkeitsrecht | Droit de personnalité |
| Stock image | Bilddatenbank | Banque d'images |
| Self print / standard print | Standarddruck | Impression standard |
| Professional print | Professioneller Druck | Impression professionnelle |
| APG poster | APG Plakat | Affiche SGA |
| Young Greens | Junge Grüne | Jeunes Vert-e-s |
| the GREENS (party) | GRÜNE | VERT-E-S |

### Known inconsistencies

These exist in the current files. Fix them when you touch the strings nearby, and keep the
fixed terms above when you do:

- French mixes *Sauvegarder* and *Enregistrer* for "Save", and *Feed-back* and *feedback*.
- French translates "Subline" as *Soulignement* (which means underline) in the logo settings
  and as *Sous-ligne* in the image editor.
- The French feedback intro addresses the user with *tu*.
- French writes *Arrière plan* without the hyphen.

## When a translation is disputed

Open a pull request with the proposed wording, or an issue if you're not sure what it should be.
Michael Schär decides.
