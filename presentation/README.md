# FlowSpace 3D presentation

A single-file, offline 3D presentation: a procedurally modelled desk (monitor, keyboard, mouse,
phone on a stand, mug, plant, notebook) whose screens show real FlowSpace captures, with smooth
camera moves between 20 slides, speaker notes and a built-in screen tour for the demo.

Presented by **Khalid Rahman Hanify** · Team: **Mohammad Sameer Azamy**, **Lemar Ahmad Noori**.

## Presenting

Open `dist/FlowSpace-Presentation.html` in Chrome or Edge (double-click works, no internet needed).

| Key                           | Action                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| → · Space · Page Down · Enter | Next slide (presentation clickers work)                                                                 |
| ← · Page Up · Backspace       | Previous slide                                                                                          |
| Home / End                    | First / last slide                                                                                      |
| **D**                         | Screen tour (demo) on the 3D monitor: ← → to change screens, click the monitor to advance, Esc to leave |
| **L**                         | Open the live site in a new tab                                                                         |
| **N**                         | Speaker notes + timer                                                                                   |
| **F**                         | Fullscreen                                                                                              |
| **M**                         | Slide menu                                                                                              |
| **H**                         | Hide the controls                                                                                       |
| **B**                         | Black screen                                                                                            |
| `#7` in the address bar       | Jump to slide 7                                                                                         |

The live-site button opens `https://flowspace.netlify.app` by default. To use another address,
open the file with `?live=https://your-site` appended, or change `DEFAULT_LIVE_URL` in
`src/slides.js` and rebuild.

Tip: for the smoothest motion, plug the laptop in and close other heavy apps; any laptop from the
last few years with a recent Chrome/Edge handles it.

## Editing and rebuilding

- Slide text, camera shots and notes: `src/slides.js`
- 3D desk models: `src/models.js` · floating set pieces: `src/extras.js` · engine: `src/main.js`

```bash
npm run presentation:dev        # live editing at http://localhost:5180
npm run presentation:build      # → presentation/dist/FlowSpace-Presentation.html
```

Re-capture the screens after UI changes (needs the sample-data preview running on port 5174):

```bash
npx vite --mode design-preview --port 5174
PW_CHANNEL=msedge npm run presentation:capture
```

The captures use the app's design-preview mode, so every name and number on the screens is
fictional sample data.
