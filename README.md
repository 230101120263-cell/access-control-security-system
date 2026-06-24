# Access Control and Security Policy Implementation

A professional MERN stack application implementing Role-Based Access Control (RBAC) with JWT authentication.

## Features

- **User Registration** - New users can register with name, email, and password
- **User Login** - Secure login with JWT token-based authentication
- **JWT Authentication** - Stateless authentication using JSON Web Tokens
- **Role-Based Access Control (RBAC)** - Three roles: Admin, Manager, User
   - **Admin**: Full access to user management and activity logs
   - **Manager**: View users, dashboard stats, and activity logs
   - **User**: Standard access to dashboard and own profile
- **Activity Logging** - System actions are stored in MongoDB (login/logout, profile/user changes)

## Project Structure

```
access-control-security-system/
├── backend/
│   ├── config/
│   │   └── db.js              # MongoDB connection
│   ├── controllers/
│   │   ├── authController.js   # Auth-related logic
│   │   └── userController.js  # User management logic
│   ├── middleware/
│   │   └── auth.js            # JWT auth & role authorization
│   ├── models/
│   │   └── User.js            # User model with roles
│   ├── routes/
│   │   ├── auth.js            # Auth routes
│   │   └── users.js           # User routes
│   ├── utils/
│   ├── validators/
│   ├── .env.example
│   ├── package.json
│   └── server.js              # Express server entry point
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/        # Reusable components (Button, Input)
│   │   │   ├── layout/        # Layout components (Header, Sidebar)
│   │   │   └── protected/    # Route guards
│   │   ├── context/
│   │   │   └── AuthContext.js # Auth state management
│   │   ├── pages/
│   │   │   ├── auth/          # Login, Register
│   │   │   ├── dashboard/     # Dashboard, Users, Profile
│   │   │   └── error/        # 404, Error pages
│   │   ├── services/         # API services
│   │   ├── App.js
│   │   └── index.js
│   └── package.json
│
└── README.md
```

## Prerequisites

- Node.js (v16 or higher)
- MongoDB Atlas account
- npm or yarn

## Setup Instructions

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create environment file:
   ```bash
   cp .env.example .env
   ```

4. Update `.env` with your MongoDB Atlas connection string:
   ```
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=your_mongodb_connection_string
   JWT_SECRET=your_secret_key
   JWT_EXPIRE=7d
   FRONTEND_URL=http://localhost:3000
   ```

5. Start the backend server:
   ```bash
   # Development mode
   npm run dev
   
   # Production mode
   npm start
   ```

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create environment file:
   ```bash
   cp .env.example .env
   ```

4. Start the development server:
   ```bash
   npm start
   ```

5. Open your browser at `http://localhost:3000`

### Run Full Project (Backend + Frontend)

Run these in two terminals from project root:

```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm start
```

Backend will run on `http://localhost:5000` and frontend on `http://localhost:3000`.

## API Endpoints

### Authentication Routes

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/auth/register` | Register new user | Public |
| POST | `/api/auth/login` | Login user | Public |
| GET | `/api/auth/me` | Get current user | Private |
| POST | `/api/auth/logout` | Logout user | Private |

### User Management Routes

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/users` | Get all users | Admin, Manager |
| POST | `/api/users` | Create user | Admin |
| GET | `/api/users/:id` | Get single user | Admin, Manager |
| PUT | `/api/users/:id` | Update user | Admin |
| DELETE | `/api/users/:id` | Delete user | Admin |
| PUT | `/api/users/:id/role` | Update user role | Admin |
| PUT | `/api/users/:id/toggle-status` | Toggle user status | Admin |
| PUT | `/api/users/profile` | Update logged-in user profile | Authenticated |
| GET | `/api/users/stats` | Dashboard statistics | Admin, Manager |

### Activity Log Routes

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/logs` | Get paginated activity logs | Admin, Manager |

## Role Permissions

| Feature | Admin | Manager | User |
|---------|:-----:|:-------:|:----:|
| View Dashboard | ✅ | ✅ | ✅ |
| View All Users | ✅ | ✅ | ❌ |
| Create Users | ✅ | ❌ | ❌ |
| Edit Users | ✅ | ❌ | ❌ |
| Delete Users | ✅ | ❌ | ❌ |
| Change Roles | ✅ | ❌ | ❌ |
| Toggle User Status | ✅ | ❌ | ❌ |
| View Activity Logs | ✅ | ✅ | ❌ |
| Edit Own Profile | ✅ | ✅ | ✅ |

## Security Features

- Password hashing with bcryptjs
- JWT token-based authentication
- Role-based route protection
- Input validation
- CORS configuration
- Environment variable protection

## License

MIT

