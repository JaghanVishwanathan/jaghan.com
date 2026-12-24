# AngularPortfolio

This project was generated with [Angular CLI](https://github.com/angular/angular-cli) version 18.2.20.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

## How the site is built

Home, My Work and The Human Side are drawn by one plain script, `public/jg/js/site.js`, styled by `public/jg/css/site.css`. Both are loaded through `angular.json`, so there is no `<script>` tag to look for.

- `src/app/components/site/` holds the markup, starts the script, keeps the address bar in step and sends the contact form.
- RocketRealm, LEGO and Flights are Angular components in `src/app/components/human/`, placed inside The Human Side.
- Addresses: `/`, `/professional`, `/contact`, `/human`. Old `/#/…` links still work. `npm run build` also runs `tools/pages.mjs`, which writes a file for each address, because GitHub Pages needs one. `ng build` alone does not.
- There is no `<base>` tag, so start every asset path with a slash.
- All sound goes through one engine, `public/jg/js/audio.js`.
- Text for search engines and link previews is in `src/index.html`.

### Where to change things

| Part | Look for, in `js/site.js` |
|---|---|
| Boarding screen | `STR` (wires), `gateWires`, `gateDraw`, `$('gate').onclick` |
| Landing globe | `A` (airports), `LEGS` (routes), `globe`, `hero` |
| "Tangle to app screen" story | `SH` (shapes), `story` |
| Jobs and degrees | `$('exp')`, `$('edu')`, `CITY` |
| Skills | `SK2`, `POS`, `EDGE`, `dome` |
| Projects | `PR` (text), `ART` (drawings, same order) |
| Languages | `SAY` (one row per phrase) |
| Contact and paper plane | `FOLD`, `paper`, `launch` |
| Ending window and departures board | `DEST`, `scene`, `flip` |
| Sounds | `FX`; overall volume is `out.gain.value` |
| LEGO rocket: timing | `T`, `L` in `lego-section/lego-scene.ts` |
| LEGO photos | `MODELS` in `lego-section/lego-wall.ts` |
| LEGO launch sound | `lego-section/lego-sound.ts`; the build-up is `LOUD` |
| LEGO brick clicks | `LEVEL` in `lego-section/lego-clicks.ts`; how many: `TICKS` in `lego-wall.ts` |
| Switching sound on, silent mode | `public/jg/js/audio.js` |

### Keep in mind

- The browser window must be the scroller. No parent may have `overflow: hidden` or `auto`, a `transform`, or a fixed height, or the pinned sections stop working.
- The markup uses ids, so use one instance per page, and check new ids and class names in the live sections against `site.css`.
- The launch sound is built in a Blob worker. A strict Content-Security-Policy needs `worker-src blob:`; without it, the sound is built on the main thread instead.
- Browsers keep a page silent until the first tap, click or key press.
- Reduced motion: no boarding screen, no sounds, no movement.
