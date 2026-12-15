# ReactCV

Martín Borba López's CV as a single page, with three machine learning demos
that run entirely in the visitor's browser: no server, no API keys, the
models are served as static files next to the page.

Built with Vite, React 18, TypeScript, MUI and TensorFlow.js.

## The demos

Each one is its own chunk, loaded only when it scrolls into view
(`src/components/DeferredRender.tsx`), so the CV itself stays light.

| Demo | Code | Model | Weights |
| --- | --- | --- | --- |
| Picky eater game: open your mouth to eat the falling food | `src/components/GameCam` | MediaPipe Face Mesh through `@tensorflow-models/face-landmarks-detection` | `public/face_mesh/` |
| Profile Q&A: ask about the CV in plain English | `src/components/BertChat` | MobileBERT through `@tensorflow-models/qna`, answering from a fixed passage | `public/qna_model/` (about 100 MB) |
| ID card detection: finds the front of a Uruguayan ID card and reads its number | `src/components/CICam` | YOLOv8 exported to a TF.js graph model; the number is read with Tesseract.js | `public/ci_detection_modelv3/` |

The two camera demos need a webcam and a page served over HTTPS (or
`localhost`). Tesseract.js is loaded from jsDelivr the first time a card is
detected. Nothing the camera sees leaves the browser.

## Running it

```bash
npm install
npm start          # Vite dev server
npm run build      # checks the Q&A model is in place, type checks, builds to dist/
npm run preview    # serves dist/
npm run lint
```

If `public/qna_model/` is missing its weights, `npm run download-qna-model`
fetches MobileBERT from TF Hub; `npm run build` refuses to build until they
are there (`scripts/verify-qna-model.js`).

## Layout

```text
src/App.tsx                    theme: follows the system, remembers the visitor's toggle
src/containers/MBorba/         the CV page and the demo descriptions
src/components/DeferredRender  lazy loading on scroll
src/components/GameCam         face mesh game
src/components/BertChat        Q&A chat
src/components/CICam           ID card detection and OCR
public/                        model weights and the PDFs linked from the page
```
