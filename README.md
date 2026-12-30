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
6. Open http://localhost:5000

## To do

- `src/services/weather.service.js` returns a fixed answer. It is not used in the front yet.

## Team

- Front end: Aboubaker Elboubkry (aboubaker-dev)
- Backend: Mehdi (mehdibonaa)
