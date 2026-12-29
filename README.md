# CodeCollab — Online Coding Collaboration

A full-stack starter project for creating coding rooms, collaborating on a shared code editor, and chatting in real time.

## Stack
- Frontend: React + Vite
- Backend: Node.js + Express
- Realtime: Socket.IO
- Database: SQLite database file powered by `sql.js` (no separate database server required)
- Authentication: JWT + bcryptjs

## Requirements
Install Node.js 20+ (Node 22 is fine) and Git.

## Run on Windows PowerShell

1. Extract this ZIP.
2. Open PowerShell in the extracted `CodeCollab_Full_Project` folder.
3. Install dependencies:

```powershell
npm run install:all
```

4. Start the backend and frontend:

```powershell
npm run dev
```

5. Open **http://localhost:5173**.

The API runs on http://localhost:5000. SQLite data is automatically created in `server/data/codecollab.sqlite`.

## First use
1. Register a new account.
2. Create a room or join a room using its room code.
3. Share the room code with another user.
4. Edit the code area; updates are broadcast to everyone in that room.
5. Use the room chat to communicate.

## Important notes
- This is a runnable learning/demo project, not a production deployment.
- Set a strong `JWT_SECRET` in `server/.env` before deployment.
- For production, add HTTPS, rate limiting, input validation, stronger authorization, backups, and a managed database.
- The shared editor uses last-write-wins whole-document synchronization. It is suitable for a starter demo, not simultaneous conflict-free editing like Google Docs.

## GitHub: push to your account

Your profile/repository destination: https://github.com/shimu615

Create a **new empty repository** on GitHub named `CodeCollab` (do not add a README, license, or .gitignore because this project already has them).

Then run these commands from the project root:

```powershell
git init
git add .
git commit -m "Initial commit: CodeCollab full-stack project"
git branch -M main
git remote add origin https://github.com/shimu615/CodeCollab.git
git push -u origin main
```

If Git says `remote origin already exists`, run:

```powershell
git remote set-url origin https://github.com/shimu615/CodeCollab.git
git push -u origin main
```

If Git asks you to sign in, complete the browser authentication prompt. Do not put your GitHub password or token inside the code.

## Project structure

```text
CodeCollab_Full_Project/
├── client/
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       └── style.css
├── server/
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── db.js
│       └── index.js
├── .gitignore
├── package.json
└── README.md
```
