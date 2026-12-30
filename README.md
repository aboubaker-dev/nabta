# Nabta

Scan a plant, read the diagnosis and follow the tasks.

- Front: HTML, CSS, JavaScript (`public/`)
- Backend: Node.js, Express, Prisma, PostgreSQL (`src/`)

## Install

1. `npm install`
2. Create an empty PostgreSQL database named `nbta`
3. Copy `.env.example` to `.env` and write your PostgreSQL password, a JWT secret and a Gemini key (https://aistudio.google.com/apikey)
4. `npm run db`
5. `npm run dev`
6. Open http://localhost:5000 on the computer and scan the QR code with your phone (same Wi-Fi)
<<<<<<< HEAD
=======
7. For the live camera, phones need https: in VS Code open Ports, forward 5000, make it Public, and write that link in `.env` as `APP_URL`
>>>>>>> 8e10619ceaf24525ee2e237fcb6fdae2360289d7

Nabta is a phone app. To see it on a computer, press F12, choose the phone view (Ctrl+Shift+M) and reload.

## To do

- `src/services/weather.service.js` returns a fixed answer. It is not used in the front yet.

Dahlia photo: vultilion, Flickr, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), colors changed. Fonts: Gabarito and Figtree (OFL).
The QR code is made with qrcode-generator by Kazuhiko Arase (MIT).

## Team

- Front end: Aboubaker Elboubkry (aboubaker-dev)
- Backend: Mehdi (mehdibonaa)
