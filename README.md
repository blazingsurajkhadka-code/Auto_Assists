# Auto_Assists

Second year project for Itahari International College.

## Local setup

### Frontend

1. Copy `frontend/.env.example` to `frontend/.env`
2. Install dependencies with `npm install`
3. Start dev server with `npm run dev`

### Backend

1. Copy `backend/.env.example` to `backend/.env`
2. Set your MySQL `DATABASE_URL` and other secrets
3. Install dependencies with `npm install`
4. Generate Prisma client with `npm run db:generate`
5. Run migrations with `npm run db:migrate`
6. Start dev server with `npm run dev`

## Deployment

This project can now be deployed as one web app:

- Vite frontend is built into `frontend/dist`
- Express serves the built frontend and the `/api/*` routes from the same server
- You still need an external MySQL database for Prisma

### One-service deployment

Recommended platform:

- Render web service for the app
- Railway MySQL or another managed MySQL provider for the database

The repo includes a root [package.json](/c:/Users/Acer%20%20predator/Desktop/24046118%20Suraj%20khadka/03%20Developement/package.json) and `render.yaml` so Render can build the whole project from one deploy.

### Render settings

- Build command: `npm run install:all && npm run build`
- Start command: `npm start`

Set these environment variables on Render:

- `DATABASE_URL=your-managed-mysql-url`
- `JWT_SECRET=your-secure-secret`
- `FRONTEND_URL=https://your-app.onrender.com`
- `CORS_ORIGIN=https://your-app.onrender.com`

After the first deploy, run this once in the Render shell:

- `npm run db:deploy --prefix backend`

### Local production test

1. Run `npm run install:all`
2. Run `npm run build`
3. Run `npm start`
4. Open `http://localhost:5000`

### Notes

- The frontend now reads API and socket URLs from environment variables for local development, but in one-service deployment it can use the same origin.
- The backend uses `node index.js` for production and `nodemon` only for local development.
- Vite build currently succeeds, but the main JavaScript bundle is large and may be worth splitting later for performance.
