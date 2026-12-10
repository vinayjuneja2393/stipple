# Stipple · 1655/Lab-06

An AI Lab tool from [1655 Studio](https://www.1655.studio/labs). Live at **https://www.1655.studio/labs/stipple**.

204 real-time WebGL2 effects (dither, ASCII, halftone, pixel, blur, glitch, retro, light, print, artistic, distort, 3D), a 5-slot effect stack with motion, a node Graph view, text/shape layers, masks, adjustments, crop, and PNG/JPG/WebP + MP4/WebM export.

## Run
`node build.js` writes `dist/index.html`, one self-contained file. Open it in Chrome, Edge or Safari, or serve `dist/` as a static site.

## Deploy
Vercel builds it with `node build.js` and serves `dist/` (see `vercel.json`). The 1655 Studio site serves it at `/labs/stipple` through a rewrite.

## Develop
- `src/js/glsl.js`: shared GLSL helpers
- `src/js/engine.js`: the WebGL2 renderer
- `src/js/fx.js`: the effect registry and the motion system
- `src/js/effects/*.js`: the 204 effects, one file per category (`extra.js` holds the 43 added in version 2)
- `src/js/app/*.js`: the UI (core, panels, tools, export, graph, main)
- `src/css/app.css` and `src/index.html`: styles and the page shell

To rebuild, run `node build.js`. The script inlines everything into `dist/index.html`. It reads sample photos from the `samples/` folder; edit `samplesDir` in `build.js` to point there.

To add an effect, call `def({ id, name, cat, c: [controls], fs: \`glsl\` })`. Each control tuple becomes a `u_<key>` uniform and a slider.
