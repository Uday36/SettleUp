# SettleUp – Smart Expense & Group Settlement Platform

SettleUp is a MERN stack web application that helps individuals and groups manage shared expenses, track payments, calculate balances, and settle outstanding amounts.

## Features

- **Authentication:** User registration and login using JWT authentication.
- **Group Management:** Create groups, update group details, and manage members.
- **Expense Management:** Add, edit, and delete group expenses.
- **Flexible Expense Splitting:** Equal, exact amount, and percentage-based splits.
- **Automatic Balance Calculation:** Calculate individual contributions and outstanding balances.
- **Settlement Management:** Create, confirm, and cancel settlements.
- **Dashboard:** View expense summaries and financial information.
- **Search & Filtering:** Search expenses and filter by group.
- **Pagination:** Navigate expense history efficiently.
- **Security:** Password hashing, protected routes, input validation, Helmet, and API rate limiting.

## Technology Stack

### Frontend
- React.js
- Vite
- JavaScript (ES6+)
- Tailwind CSS
- React Router
- Axios
- Lucide React

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT Authentication
- bcryptjs
- Helmet
- Express Rate Limit

## Project Structure

```text
SettleUp/
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── .env.example
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
│
├── .gitignore
└── README.md
```

## Prerequisites

Make sure you have installed:

- Node.js
- npm
- MongoDB (local installation or MongoDB Atlas)
- Git

## Installation & Setup

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd SettleUp
```

### 2. Backend Setup

```bash
cd server
npm install
```

Create a `.env` file inside the `server` directory:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
CLIENT_URL=http://localhost:5173
JWT_SECRET=your_secure_jwt_secret
JWT_EXPIRES_IN=7d
```

Start the backend:

```bash
npm run dev
```

The backend will run at:

`http://localhost:5000`

### 3. Frontend Setup

Open another terminal:

```bash
cd client
npm install
```

Create a `.env` file inside the `client` directory:

```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

The frontend will run at:

`http://localhost:5173`

## Application Workflow

1. Register or log in to your account.
2. Create a group.
3. Add registered users as group members.
4. Add expenses and select who paid.
5. Choose participants and an expense-splitting method.
6. View automatically calculated balances.
7. Create settlements to record payments.
8. Confirm or cancel settlements.
9. Track financial summaries from the dashboard.

## Expense Splitting Methods

- **Equal Split:** Divides the expense equally among selected participants.
- **Exact Split:** Allows users to specify each participant's exact share.
- **Percentage Split:** Divides the expense according to specified percentages.

## Security

- Passwords are hashed using bcryptjs.
- JWT-based authentication protects private API routes.
- Helmet provides HTTP security headers.
- Rate limiting helps protect authentication endpoints.
- Environment variables are used for sensitive configuration.
- Group membership and permissions are checked for protected operations.

## Available Scripts

### Frontend

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Create production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |

### Backend

| Command | Description |
|---|---|
| `npm run dev` | Start backend with Nodemon |
| `npm start` | Start backend normally |

## Future Improvements

- Redis caching
- Docker and Docker Compose
- Advanced analytics and visualizations
- Enhanced reporting and export options

## Author

**Uday Sahu**

- GitHub: https://github.com/Uday36
- LinkedIn: https://linkedin.com/in/udaysahuu

---

Developed as part of the MERN Stack Practical Technical Assessment.