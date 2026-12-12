# 📺 Play - Full Stack Video Streaming Platform

A full-stack video streaming application built with modern web technologies. Features user authentication, video uploads with cloud storage, playlists, subscriptions, likes, comments, tweets, and comprehensive video analytics.

## 🎯 Features

### Core Features
- **User Management** - Registration, login, profile management, password updates
- **Video Upload & Management** - Upload videos with thumbnail generation, delete, update metadata
- **Video Streaming** - Adaptive quality streaming with FFmpeg processing
- **Playlists** - Create, manage, and organize playlists; save playlists from other users
- **Subscriptions** - Subscribe/unsubscribe to channels, manage subscribers
- **Social Features** - Like/dislike videos and comments, add comments, tweet updates
- **Watch Later** - Add videos to watch later queue
- **Dashboard Analytics** - View channel statistics, video views, watch history

## 🏗️ Tech Stack

### Frontend
- **React 19** - UI framework with Vite for fast development
- **TypeScript** - Type-safe development
- **Redux Toolkit & Redux Persist** - State management with persistence
- **Tailwind CSS** - Utility-first CSS framework
- **React Router v7** - Client-side routing
- **Axios** - HTTP client with interceptors
- **Plyr/Video.js** - Video player components
- **Lucide Icons** - Icon library

### Backend
- **Node.js & Express 5** - REST API server
- **PostgreSQL (Neon) & Prisma** - Relational database with a type-safe ORM and versioned migrations
- **JWT** - Authentication & authorization
- **Cloudinary** - Cloud storage for videos and images
- **FFmpeg** - Video processing (bundled through `ffmpeg-static` and `ffprobe-static`)
- **Multer** - File upload middleware
- **Bcrypt** - Password hashing
- **Cors & Cookie Parser** - Security middleware

### Database
- **PostgreSQL** hosted on [Neon](https://neon.tech)
- **Tables**: User, Video, WatchHistory, WatchLater, VideoView, Comment, Reaction, Playlist, PlaylistVideo, SavedPlaylist, Subscription, Tweet

> The project originally used MongoDB with Mongoose. See [Database Migration](#-database-migration-mongodb--postgresql) for what changed and why.

## 📋 Prerequisites

Before you begin, ensure you have installed:
- **Node.js** (v20.19 or higher, required by Prisma 7)
- **npm** or **yarn**
- **A PostgreSQL database** (a free Neon project or a local Postgres)
- **Cloudinary Account** (for media storage)

FFmpeg does not need a separate install.

## 🚀 Quick Start

### Clone the Repository
```bash
git clone https://github.com/nischay42/Play.git
cd Play
```

### Backend Setup

#### 1. Navigate to Backend Directory
```bash
cd Backend
```

#### 2. Install Dependencies
```bash
npm install
```

#### 3. Create Environment Variables
Create a `.env` file in the Backend directory:
```env
PORT=8000
CORS_ORIGIN=http://localhost:5173
DIRECT_URL="postgresql://user:password@host/dbname?sslmode=require"
ACCESS_TOKEN_SECRET=your_access_token_secret
ACCESS_TOKEN_EXPIRY=2d
REFRESH_TOKEN_SECRET=your_refresh_token_secret
REFRESH_TOKEN_EXPIRY=30d
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

#### 4. Set Up the Database
```bash
npx prisma generate         # generate the Prisma Client
npx prisma migrate deploy   # create the tables in your database
```

#### 5. Start Backend Development Server
```bash
npm run dev
```
Backend will run on `http://localhost:8000`

### Frontend Setup

#### 1. Navigate to Frontend Directory
```bash
cd Frontend
```

#### 2. Install Dependencies
```bash
npm install
```

#### 3. Create Environment Variables
Create a `.env` file in the Frontend directory:
```env
VITE_API_URL=http://localhost:8000
```

#### 4. Start Frontend Development Server
```bash
npm run dev
```
Frontend will run on `http://localhost:5173`

## 📁 Project Structure

```
03-chai aur backend/
├── Backend/
│   ├── prisma/
│   │   ├── schema.prisma    # Database schema
│   │   └── migrations/      # SQL migrations
│   ├── src/
│   │   ├── controllers/     # Business logic for each route
│   │   ├── routes/          # API endpoint definitions
│   │   ├── middlewares/     # Authentication, error handling, file upload
│   │   ├── utils/           # Helper functions (API responses, error handling, Cloudinary)
│   │   ├── db/              # Prisma client (PostgreSQL)
│   │   ├── app.js           # Express app setup
│   │   └── index.js         # Server entry point
│   ├── public/temp/         # Temporary file storage
│   ├── package.json
│   └── README.md
│
├── Frontend/
│   ├── src/
│   │   ├── api/             # API client functions
│   │   ├── app/             # Redux store setup
│   │   ├── components/      # Reusable React components
│   │   ├── pages/           # Page components
│   │   ├── features/        # Redux slices
│   │   ├── context/         # React context (e.g., ToastContext)
│   │   ├── hooks/           # Custom React hooks
│   │   ├── utils/           # Utility functions
│   │   ├── App.tsx          # Main app component
│   │   └── main.tsx         # React DOM entry
│   ├── package.json
│   └── README.md
│
└── README.md (this file)
```

## 🔌 API Endpoints Overview

The backend provides RESTful API endpoints organized by resource:

| Resource | Endpoints |
|----------|-----------|
| **Users** | Auth, profile, subscriptions |
| **Videos** | Upload, fetch, delete, views, search |
| **Playlists** | Create, manage, add/remove videos, save playlists |
| **Comments** | Add, delete, manage comment threads |
| **Likes** | Like/dislike videos and comments |
| **Subscriptions** | Subscribe, get subscriber lists |
| **Tweets** | Post, delete user tweets |
| **Dashboard** | Channel analytics & statistics |

See [Backend README](./Backend/README.md) for detailed endpoint documentation.

## 🛠️ Available Scripts

### Backend
```bash
npm run dev                  # Start development server with Nodemon
npx prisma migrate dev       # Create and apply a migration (development)
npx prisma migrate deploy    # Apply migrations (production)
npx prisma generate          # Regenerate the Prisma Client
npx prisma studio            # Browse the database in the browser
```

### Frontend
```bash
npm run dev        # Start Vite development server
npm run build      # Build for production (TypeScript check + Vite build)
npm run preview    # Preview production build
npm run lint       # Run ESLint
```

## 🗄️ Database Schema Overview

### Core Tables
- **User** - User accounts, authentication, profile info
- **Video** - Video metadata, files, view count, duration
- **WatchHistory / WatchLater** - Which videos a user watched or queued
- **VideoView** - Individual view events used for analytics
- **Comment** - Comments on videos
- **Reaction** - Likes and dislikes on videos, comments and tweets
- **Playlist / PlaylistVideo / SavedPlaylist** - Playlists, their videos, and playlists saved by users
- **Subscription** - Channel subscriptions
- **Tweet** - User tweets/updates

Relations are enforced with foreign keys. The full model, relationship diagram and constraints are in the [Backend README](./Backend/README.md#%EF%B8%8F-database-schema).

## 🔄 Database Migration (MongoDB → PostgreSQL)

The backend was migrated from MongoDB and Mongoose to PostgreSQL and Prisma.

**Why:**
- Enforced relationships (foreign keys) instead of arrays of ids that can point at deleted records
- Joins and counts handled by the database instead of long aggregation pipelines
- A single schema file with versioned migrations and a type-safe client

**What changed:**
- Array fields (`watchHistory`, `watchLater`, playlist videos, saved playlists) became join tables
- The `Like` collection became a `Reaction` table with a like/dislike enum, with one reaction allowed per user and target
- Every controller was rewritten to use Prisma queries instead of Mongoose aggregations
- Model methods and hooks (password hashing, token generation) moved into plain functions
- Existing records kept their original ids, so every reference stayed valid
- Dangling references that MongoDB had allowed were found and skipped during the data copy

The full before-and-after mapping and the migration steps are in the [Backend README](./Backend/README.md#-migration-from-mongodb).

## 🔐 Authentication Flow

1. User registers/logs in with email (or username) and password
2. Backend validates credentials and returns JWT tokens (also set as httpOnly cookies)
3. Frontend stores token in Redux + localStorage (redux-persist)
4. API requests include token in Authorization header
5. Backend middleware validates JWT on protected routes
6. Automatic token refresh on 401 response

## 📸 Features Highlights

### Video Management
- Upload videos (processed with FFmpeg)
- View tracking
- Duration calculation

### Social Features
- Subscribe to channels
- Like/dislike videos and comments
- Comment on videos
- Create tweets
- Add to playlists
- Save playlists

### User Dashboard
- Channel statistics
- Upload history
- Analytics graphs
- Subscriber management

## 🚨 Error Handling

The API uses standardized error responses:
```json
{
  "statusCode": 400,
  "data": null,
  "message": "Error description",
  "success": false
}
```

Common status codes:
- `200` - Success
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `500` - Server Error

## 📦 Deployment

### Frontend (Vercel)
```bash
npm run build
# Deploy the dist/ folder to Vercel
```

### Backend (Your preferred hosting)
- Set the environment variables (`DIRECT_URL`, token secrets, Cloudinary keys, `CORS_ORIGIN`)
- Run `npx prisma generate` as part of the build
- Run `npx prisma migrate deploy` to apply migrations to the production database
- Deploy to Railway, Render, or your server
- Ensure the Neon database is reachable from the host

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

When changing the data model, edit `Backend/prisma/schema.prisma` and commit the generated migration.

## 📝 License

This project is licensed under the ISC License.

## 👨‍💻 Author

**Nischay** - Full Stack Developer

## 📚 Learning Resources

This project was originally built following the "Chai aur Backend" YouTube series with JavaScript/Node.js backend development practices and patterns, and later migrated from MongoDB to PostgreSQL with Prisma.

## 🐛 Troubleshooting

### Port Already in Use
```bash
# macOS / Linux
lsof -ti:8000 | xargs kill -9

# Windows (PowerShell)
netstat -ano | findstr :8000
taskkill /PID <PID> /F
```

### Database Connection Error
- Check that `DIRECT_URL` in `Backend/.env` is a clean PostgreSQL connection string
- Copy a fresh string from the Neon console and make sure the password is included
- Restart the server after editing `.env`

### Prisma Errors
- `Unknown argument` means the generated client is out of date. Run `npx prisma migrate dev` or `npx prisma generate` and restart
- `Foreign key constraint violated` means a referenced record doesn't exist

### Cloudinary Upload Fails
- Verify Cloudinary credentials
- Check file size limits
- Ensure account has upload permissions

## 📞 Support

For issues and questions, please open an issue on GitHub or check the Backend/Frontend README files for specific documentation.

---

**Happy Coding! 🚀**
