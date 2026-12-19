# ReactCV

Martín Borba López's CV, with three machine learning demos that run entirely
in the visitor's browser: no server, no API keys. The home page has the CV and
a card per demo; each demo has its own page at `/demos/<slug>`.

Built with Vite, React 18, TypeScript, MUI, TensorFlow.js and Transformers.js.

## The demos

Each one is its own chunk (`src/components/DeferredRender.tsx`), so the CV
itself stays light. A demo shows blurred behind a start button
(`src/components/BlurGate.tsx`) and opens no camera and downloads no model
until the visitor clicks it.

Render answers an unknown path with a redirect to `/`, so the build writes a
copy of `index.html` at each demo path (the `demo-pages` plugin in
`vite.config.ts`), and demo links end in a slash (`/demos/chat/`): without
it Render redirects before looking for the file. A new demo needs its slug in
`src/containers/MBorba/demoSlugs.ts`.

| Demo | Code | Model | Weights |
| --- | --- | --- | --- |
| Sketch guessing game: draw, and it guesses which of 345 things it is | `src/components/SketchGame` | A small CNN trained here (`training/sketch/`) on Quick, Draw! bitmaps, run by hand-written TypeScript inference | `public/sketch_model/` (float16, about 1 MB) |
| Picky eater game: open your mouth to eat the falling food | `src/components/GameCam` | MediaPipe Face Mesh through `@tensorflow-models/face-landmarks-detection` | `public/face_mesh/` |
| Profile Q&A: ask about the CV in plain language | `src/components/ProfileChat` | LFM2.5 350M through Transformers.js on WebGPU, in a Web Worker, answering from the profile in `profile.ts` | Hugging Face (`onnx-community/LFM2.5-350M-ONNX`, about 260 MB, downloaded on demand and cached) |
| ID card detection: finds the front of a Uruguayan ID card and reads its number | `src/components/CICam` | YOLOv8 exported to a TF.js graph model; the number is read with Tesseract.js | `public/ci_detection_modelv3/` |

The two camera demos need a webcam and a page served over HTTPS (or
`localhost`). Tesseract.js is loaded from jsDelivr the first time a card is
detected. Nothing the camera sees leaves the browser.

The chat model only downloads when the visitor clicks "Load the model". It
needs WebGPU; without it the chat answers with the closest line of the
profile. Qwen2.5 0.5B was tried first: its q4f16 build produced garbage on
WebGPU and its q8 build took about 40 s per answer. LFM2.5's quantized
builds do not run on the WASM backend, hence no CPU fallback.

The sketch model is trained with PyTorch from `training/sketch/`:
`download.py` fetches the first 5500 bitmaps of each category with HTTP range
requests, `train.py` trains it and exports `model.bin`, `model.json` and test
vectors, and `game_words.py` adds the categories it recognizes best as the
game's words. Copy `model.bin` and `model.json` to `public/sketch_model/`.
The dataset is [Quick, Draw!](https://github.com/googlecreativelab/quickdraw-dataset)
by Google, CC BY 4.0.

## Running it

```bash
npm install
npm start          # Vite dev server
npm run build      # type checks, builds to dist/
npm run preview    # serves dist/
npm run lint
```

## Layout

```text
src/App.tsx                    routes, and the theme (follows the system, remembers the toggle)
src/containers/MBorba/         the home page, the demo pages and the demo descriptions
src/components/DeferredRender  lazy loading, with an optional start gate
src/components/BlurGate        the blurred overlay with the start button
src/components/GameCam         face mesh game
src/components/ProfileChat     chat with a small LLM (worker, profile, UI)
src/components/CICam           ID card detection and OCR
public/                        model weights and the PDFs linked from the page
```
