# app/app: audit

Each operation of the contract with the calls of the prototype it stands for: file:line and the
line as it is. An operation with no call is not in the contract. Lines cut at 110 characters.
The page (the part sketch) runs in the browser only: here its lines.

## apps.read

- `app/app.js:207` the page's load: `app.json` read with the library, the model, the rooms' files.

## apps.check

- `app/app.js:144` `SITE.checks({ layers: Object.keys(ABOVE).filter(k => !floors.includes(k)), floors })`:
  every layer and floor the model names is one of the app's file.

## The page

- `app/app.js:67` `page('sketch', {`: the same page: the menu of floors and rooms, the modes (3D, 2D,
  Documents, Cabinet), the panel (View, Finish), the dock's views, the sun, the help.
- `index.html`: the same body; the styles `ui.css` (the prototype's `core/ui.css`, unchanged); the
  libraries by an import map (valibot, xlsx, three and its addons, from jsDelivr); the page's
  script `js/app/app.js`, compiled of `ts/`.

## Not as in the prototype, on purpose

- The app's file version 2 (data/app/app.json): the fields no code reads gone (light.inside,
  edges.layer, light.sun.azimuth and elevation, light.clouds.value); the prototype's is
  proto/app/app.json, version 1, and is left as it is.
- The data read from data/ (app/, library/, house/model.json, room/); the help says data/room/
  for the files exported.
- Documents: no Restore data (the screen is read only).
