# SettleUp

SettleUp is a group expense management application that helps people track shared expenses and settle balances. Users can create groups, add members, record expenses, choose how costs are split, and see who owes whom.

## Live Demo

- **Frontend:** https://settle-up-opal-psi.vercel.app
- **Backend:** https://settleup-fgpn.onrender.com

## Features

- User registration and login
- Create and manage expense groups
- Add members to groups
- Add, edit, and delete expenses
- Record who paid for an expense
- Split expenses equally, by exact amounts, or by percentage
- Track individual and group balances
- Record and view settlements
- View expense summaries
- Search and pagination
- Protected API routes and input validation

## Tech Stack

**Frontend**
- React
- Vite
- JavaScript
- Tailwind CSS
- React Router
- Axios
- Lucide React

**Backend**
- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT Authentication
- bcryptjs
- Redis
- Cloudinary
- Multer
- Helmet
- express-rate-limit

**Development**
- Docker
- Docker Compose
- Git and GitHub

## Project Structure

SettleUp/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── context/
│   │   ├── services/
│   │   └── ...
│   ├── Dockerfile
│   └── package.json
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── utils/
│   ├── Dockerfile
│   └── package.json
│
├── docker-compose.yml
├── .gitignore
└── README.md


## Getting Started

### Prerequisites

- Node.js
- MongoDB
- npm

### 1. Clone the Repository

```bash
git clone https://github.com/Uday36/SettleUp.git
cd SettleUp
```

### 2. Install Dependencies

Install frontend dependencies:

```bash
cd client
npm install
```

Install backend dependencies:

```bash
cd ../server
npm install
```

### 3. Environment Variables

Create a `.env` file inside the `server` directory:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/settleup
JWT_SECRET=your_jwt_secret
CLIENT_URL=http://localhost:5173
```

Create a `.env` file inside the `client` directory:

```env
VITE_API_URL=http://localhost:5000
```

Use the API URL format expected by the Axios configuration in the project.

### 4. Run the Application

Start the backend:

```bash
cd server
npm run dev
```

Start the frontend in another terminal:

```bash
cd client
npm run dev
```

Open:

```text
http://localhost:5173
```

## Run with Docker

Docker Compose can start the frontend, backend, and MongoDB together.

Make sure Docker Desktop is running, then execute this command from the project root:

```bash
docker compose up -d --build
```

The application will be available at:

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:5000 |
| MongoDB | mongodb://localhost:27017 |

The MongoDB data is stored in a Docker volume named `settleup_mongodb_data`.

### Useful Docker Commands

Check running containers:

```bash
docker compose ps
```

View logs:

```bash
docker compose logs -f
```

Stop the containers:

```bash
docker compose down
```

Start the containers again:

```bash
docker compose up -d
```

Rebuild and start:

```bash
docker compose up -d --build
```

To remove the containers and the stored MongoDB volume:

```bash
docker compose down -v
```

## How It Works

1. Register or log in to your account.
2. Create a group and add its members.
3. Add an expense and select the person who paid.
4. Choose the members involved in the expense.
5. Select an equal, exact amount, or percentage split.
6. View updated balances to see who owes money.
7. Record settlements when members pay each other.

## Expense Splitting

SettleUp supports three ways to divide an expense:

- **Equal Split:** Divides the expense equally among selected members.
- **Exact Split:** Allows each member's share to be entered manually.
- **Percentage Split:** Divides the expense using percentage values.

Balances are updated when expenses or settlements are changed.

## Author

**Uday Sahu**

- GitHub: https://github.com/Uday36
- LinkedIn: https://linkedin.com/in/udaysahuu