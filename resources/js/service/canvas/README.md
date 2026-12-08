# The Image Engines

## Principles

- All user interaction must be done outside the engine
- Inside the engine, data changes are propagated through `EngineEvents` (observer pattern)
- Every canvas is cached and only redrawn when needed

## Structure

### Image engines

- An image engine is the main class, that exposes the API to the outside world
- It provides the drawing context of the main canvas to the sub-engines
- `BaseImageEngine` holds what all engines share (logo, size, bleed,
  background, copyright, mouse and dragging). A concrete engine extends it:
  - creates its sub-engines in its constructor (after `super()`)
  - implements `_drawSubEngines(forceRepaint)`: draws the sub-engines in order
  - implements `_foregroundEngine()`: the draggable sub-engine with the text,
    which competes with the background for the mouse
- `ImageEngine`: the image editor. Background, shadows, border, bars, logo
  and copyright. Its look depends on the style set.
- `CampaignImageEngine`: the campaign post ("Wahlkampf-Post"). Photo, a
  rotated banner with a quote and the candidate's name (`BannerEngine`), a
  speech bubble (`BubbleEngine`), the logo in the top left corner and the
  photo credit on the left edge. Its measures are in
  `campaign/CampaignConstants.js`.

### Pure helpers

- `misc/TextLayout.js`: line breaking and justification, fitting text into
  a width and finding the largest font scale that fits
- `misc/CampaignGeometry.js`: the geometry of the campaign post (rotation,
  banner limits, bubble position)
- They don't touch the canvas and are tested in `tests/js`

### Sub-engines

- Every object type of the image has its own sub-engine (e.g. `BackgroundEngine`, `LogoEngine`, `BarsEngine`)
- Sub-engines are responsible for creating and updating their Layers, Blocks and Elements
- Sub-engines receive the `EngineEvents` and the main canvas as class as a dependencies
- They must implement a `draw()` method that paints their canvas on the main canvas

### Layers

- Layers position their block on the main canvas

### Blocks

- Blocks group together elements of the same type (e.g. all bar elements)
- They are responsible for positioning their elements
- If a block contains only one element, it may be omitted. The layer will then use the element instead

### Elements

- Elements are the smallest building blocks of the image (e.g. a bar)
- They are responsible for drawing themselves

## Wrap up

- All properties are set on the image engine, sub-engines may subscribe to changes via `EngineEvents`
- If you call `draw()` on the image engine, the following chain is triggered:
  `<ImageEngine>.draw()` -> `<SubEngine>.draw()` -> `<Layer>.draw()` -> `<Block>.draw()` -> `<Element>.draw()`
- Sub-engines may trigger events while drawing (e.g. `_bannerGeometry`), so
  sub-engines drawn later can follow them (e.g. the bubble follows the banner)

## Using an engine in a component

- `OCanvasPreview` shows the engine's canvas and handles the mouse
- `EngineBindingMixin` maps store state to engine properties: declare the
  bindings in the component option `engineBindings`
- See `OImagery` (editor) and `OCampaignPost` (campaign post)
