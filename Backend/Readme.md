# Backend API Documentation

A Node.js/Express backend service for Play - a full-stack video streaming platform with comprehensive video management, social features, and analytics. Data is stored in **PostgreSQL (Neon)** and accessed through **Prisma ORM**.

## 📋 Table of Contents

- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [Project Structure](#project-structure)
- [API Endpoints](#api-endpoints)
- [Database Schema](#database-schema)
- [Migration from MongoDB](#migration-from-mongodb)
- [Authentication](#authentication)
- [Middleware](#middleware)
- [Utilities](#utilities)
- [Scripts](#scripts)
- [Troubleshooting](#troubleshooting)

## 🚀 Quick Start

### Prerequisites
- Node.js (v20.19+, required by Prisma 7)
- PostgreSQL database (a free [Neon](https://neon.tech) project works, or a local Postgres)
- Cloudinary account

FFmpeg and FFprobe are bundled through the `ffmpeg-static` and `ffprobe-static` packages, so no separate FFmpeg install is needed.

### Installation

```bash
# Install dependencies
npm install

# Create .env file and fill in your values
cp .env.sample .env

# Generate the Prisma Client
npx prisma generate

# Apply the database migrations to your database
npx prisma migrate deploy

# Start development server
npm run dev
```

Server runs on `http://localhost:8000`

> While changing `prisma/schema.prisma` during development, use `npx prisma migrate dev --name <change-name>` instead of `migrate deploy`. It creates the migration and regenerates the client.

## 🔧 Environment Variables

Create a `.env` file in the root of the Backend directory:

```env
# Server Configuration
PORT=8000
CORS_ORIGIN=http://localhost:5173

# Database (PostgreSQL / Neon)
DIRECT_URL="postgresql://user:password@host/dbname?sslmode=require"

# Access token / Refresh token
ACCESS_TOKEN_SECRET=your_access_token_secret
ACCESS_TOKEN_EXPIRY=2d
REFRESH_TOKEN_SECRET=your_refresh_token_secret
REFRESH_TOKEN_EXPIRY=30d

# Cloudinary (Media Storage)
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

### Environment Variable Details

| Variable | Purpose | Example |
|----------|---------|----------|
| `PORT` | Server port | 8000 |
| `CORS_ORIGIN` | Frontend URL allowed by CORS | http://localhost:5173 |
| `DIRECT_URL` | PostgreSQL connection string used by the Prisma client (`src/db/db.js`) | postgresql://user:pass@host/dbname?sslmode=require |
| `ACCESS_TOKEN_SECRET` | Secret used to sign access tokens | random_long_string_here |
| `ACCESS_TOKEN_EXPIRY` | Access token lifetime | 2d |
| `REFRESH_TOKEN_SECRET` | Secret used to sign refresh tokens | another_random_long_string |
| `REFRESH_TOKEN_EXPIRY` | Refresh token lifetime | 30d |
| `CLOUDINARY_*` | Cloudinary API credentials | From Cloudinary dashboard |

> Never commit `.env` or paste connection strings into code. If a credential is ever pushed to a repository, rotate it immediately.

## 📁 Project Structure

```
Backend/
├── prisma/
│   ├── schema.prisma        # Data model (source of truth for the database)
│   └── migrations/          # SQL migrations, applied with `prisma migrate deploy`
├── prisma.config.js         # Prisma CLI configuration
│
└── src/
    ├── controllers/         # Business logic for each feature
    │   ├── user.controller.js
    │   ├── video.controller.js
    │   ├── playlist.controller.js
    │   ├── comment.controller.js
    │   ├── like.controller.js
    │   ├── subscription.controller.js
    │   ├── tweet.controller.js
    │   ├── dashboard.controller.js
    │   └── healthcheck.controller.js
    │
    ├── routes/              # API endpoint definitions
    │   ├── user.routes.js
    │   ├── video.routes.js
    │   ├── playlist.routes.js
    │   ├── comment.routes.js
    │   ├── like.routes.js
    │   ├── subscription.routes.js
    │   ├── tweet.routes.js
    │   ├── dashboard.routes.js
    │   └── healthcheck.routes.js
    │
    ├── middlewares/         # Custom middleware
    │   ├── auth.middleware.js      # JWT verification
    │   ├── error.middleware.js     # Global error handler
    │   └── multer.middleware.js    # File upload handling
    │
    ├── utils/               # Utility functions
    │   ├── apiError.js              # Standardized error class
    │   ├── apiResponse.js           # Standardized response class
    │   ├── asyncHandler.js          # Async error wrapper
    │   └── cloudinary.js            # Cloudinary upload/delete
    │
    ├── db/
    │   └── db.js            # Prisma client (PostgreSQL via the pg driver adapter)
    │
    ├── constants.js         # App constants
    ├── app.js               # Express app configuration
    └── index.js             # Server entry point
```

### Database client

```javascript
// src/db/db.js
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import pg from 'pg'
import "dotenv/config";

const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL })
const db = new PrismaClient({ adapter: new PrismaPg(pool) })

export default db
```

Controllers import `db` and query it directly, for example `db.video.findMany({ where: { isPublished: true } })`.

## 🔌 API Endpoints

All IDs are strings (UUIDs for new records). Responses use `id` as the identifier field.

### Health Check
```
GET /api/v1/healthcheck
```
Returns server health status.

### User Management

#### Register
```
POST /api/v1/users/register
Body: { email, fullname, username, password }
Response: { user }   (access and refresh tokens are set as httpOnly cookies)
```

#### Login
```
POST /api/v1/users/login
Body: { email | username, password }
Response: { user, accessToken, refreshToken }   (tokens are also set as httpOnly cookies)
```

#### Refresh Token
```
POST /api/v1/users/refresh-token
Returns: New access token
```

#### Logout
```
POST /api/v1/users/logout
Protected: ✅ Requires JWT
```

#### Get Current User
```
GET /api/v1/users/current-user
Protected: ✅ Requires JWT
```

#### Update User
```
PATCH /api/v1/users/update-account
Protected: ✅ Requires JWT
Body: { email, fullname, password }
```

#### Get User Channel
```
GET /api/v1/users/channel/:username
Returns: channel details with subscribers count, subscribed count and isSubscribed
```

#### Get User Watch History
```
GET /api/v1/users/watch-history
Protected: ✅ Requires JWT
```

#### Update Avatar
```
PATCH /api/v1/users/avatar
Protected: ✅ Requires JWT
Form: multipart/form-data with avatar file
```

#### Update Cover Image
```
PATCH /api/v1/users/cover-image
Protected: ✅ Requires JWT
Form: multipart/form-data with cover image file
```

### Video Management

#### Upload Video
```
POST /api/v1/videos
Protected: ✅ Requires JWT
Form: multipart/form-data
Fields: videoFile, thumbnail, title, description, category, isPublished
```
The video duration is calculated on the server with FFprobe and stored as `mm:ss`.

#### Get All Videos
```
GET /api/v1/videos?page=1&limit=12&category=All&sortBy=createdAt&sortOrder=desc&search=term&random=false
Query Parameters: page, limit, category, sortBy, sortOrder, search, random
```
`random=true` on page 1 returns a random selection for the home feed.

#### Get Video by ID
```
GET /api/v1/videos/:videoId
```

#### Get User Videos
```
GET /api/v1/videos/user/:userId?page=1&limit=10
```

#### Delete Video
```
DELETE /api/v1/videos/:videoId
Protected: ✅ Requires JWT (owner only)
```
Removes the video's comments, reactions, views, playlist entries, watch history and watch later entries in a single database transaction, then deletes the files from Cloudinary.

#### Update Video
```
PATCH /api/v1/videos/:videoId
Protected: ✅ Requires JWT (owner only)
Body: { title, description, category, thumbnail, isPublished }
```

#### Toggle Publish Status
```
PATCH /api/v1/videos/:videoId/toggle-publish
Protected: ✅ Requires JWT (owner only)
```

#### Get Video Views
```
GET /api/v1/videos/:videoId/views
```

### Playlist Management

#### Create Playlist
```
POST /api/v1/playlists
Protected: ✅ Requires JWT
Body: { name, description }
```

#### Get All Playlists
```
GET /api/v1/playlists/all?page=1&limit=10&type=all
Query Parameters: page, limit, type (user/saved/all)
Protected: ✅ Requires JWT
```

#### Get Public Playlists
```
GET /api/v1/playlists/public?page=1&limit=10&sortBy=createdAt&search=term
Query Parameters: page, limit, sortBy (createdAt/name/videosCount), search
```

#### Get Playlists by User
```
GET /api/v1/playlists/user/:videoId
Protected: ✅ Requires JWT
Returns: the user's playlists with `isVideoInPlaylist` for the given video
```

#### Get Playlist by ID
```
GET /api/v1/playlists/:playlistId
```

#### Update Playlist
```
PATCH /api/v1/playlists/:playlistId
Protected: ✅ Requires JWT (owner only)
Body: { name, description }
```

#### Delete Playlist
```
DELETE /api/v1/playlists/:playlistId
Protected: ✅ Requires JWT (owner only)
```

#### Add Video to Playlist
```
PATCH /api/v1/playlists/add/:videoId/:playlistId
Protected: ✅ Requires JWT
```

#### Remove Video from Playlist
```
PATCH /api/v1/playlists/remove/:videoId/:playlistId
Protected: ✅ Requires JWT
```

#### Save Playlist
```
PATCH /api/v1/playlists/save/:playlistId
Protected: ✅ Requires JWT
```

#### Get Saved Playlists
```
GET /api/v1/playlists/saved
Protected: ✅ Requires JWT
```

#### Check If Playlist Is Saved
```
GET /api/v1/playlists/check-saved/:playlistId
Protected: ✅ Requires JWT
Returns: { isSaved }
```

#### Watch Later Operations
```
PATCH /api/v1/playlists/watch-later/add/:videoId        # Add to watch later
PATCH /api/v1/playlists/watch-later/remove/:videoId     # Remove from watch later
GET /api/v1/playlists/watch-later                        # Get watch later playlist
GET /api/v1/playlists/watch-later/check/:videoId        # Check if in watch later
```

### Comments

#### Add Comment
```
POST /api/v1/comments/:videoId
Protected: ✅ Requires JWT
Body: { content }
```

#### Get Video Comments
```
GET /api/v1/comments/:videoId?page=1&limit=10
```

#### Delete Comment
```
DELETE /api/v1/comments/:commentId
Protected: ✅ Requires JWT (owner only)
```

#### Update Comment
```
PATCH /api/v1/comments/:commentId
Protected: ✅ Requires JWT (owner only)
Body: { content }
```

### Likes and Dislikes

Likes and dislikes are stored as reactions (`like` or `dislike`) on a video, comment or tweet. A user can have one reaction per target. Clicking the same reaction again removes it, and clicking the other one switches it.

#### Toggle Video Reaction
```
POST /api/v1/likes/toggle/v/:videoId/:type
Protected: ✅ Requires JWT
Params: type (like | dislike)
```

#### Toggle Comment Reaction
```
POST /api/v1/likes/toggle/c/:commentId/:type
Protected: ✅ Requires JWT
Params: type (like | dislike)
```

#### Get Comment Reactions
```
GET /api/v1/likes/c/:commentId
Returns: { likesCount, dislikesCount, userReaction }
```

#### Get Video Reactions
```
GET /api/v1/likes/videos/:videoId
```

#### Get User Liked Videos
```
GET /api/v1/likes/videos
Protected: ✅ Requires JWT
Returns: { LikedCount, DislikedCount, likedVideos }
```

### Subscriptions

#### Toggle Subscription
```
POST /api/v1/subscriptions/c/:channelId
Protected: ✅ Requires JWT
```

#### Get Channel Subscribers
```
GET /api/v1/subscriptions/c/:channelId
```

#### Get User Subscriptions
```
GET /api/v1/subscriptions/u/:subscriberId?page=1&limit=10
```

### Tweets

#### Create Tweet
```
POST /api/v1/tweets
Protected: ✅ Requires JWT
Body: { content }
```

#### Get User Tweets
```
GET /api/v1/tweets/user/:userId?page=1&limit=10
```

#### Update Tweet
```
PATCH /api/v1/tweets/:tweetId
Protected: ✅ Requires JWT (owner only)
Body: { content }
```

#### Delete Tweet
```
DELETE /api/v1/tweets/:tweetId
Protected: ✅ Requires JWT (owner only)
```
Deletes the tweet's reactions and the tweet in one transaction.

### Dashboard

#### Get Channel Statistics
```
GET /api/v1/dashboard/stats
Protected: ✅ Requires JWT
Returns: total views, total likes and subscriber count for the channel
```

#### Get Videos by Channel
```
GET /api/v1/dashboard/videos?page=1&limit=10
Protected: ✅ Requires JWT
Returns: the channel's videos with likesCount and dislikesCount, plus pagination
```

## 🗄️ Database Schema

The database is PostgreSQL, modelled in `prisma/schema.prisma`. Relations are enforced with foreign keys, and every table has a UUID `id`, `createdAt` and (where relevant) `updatedAt`.

### Entity relationships

```mermaid
erDiagram
    User ||--o{ Video : uploads
    User ||--o{ Playlist : owns
    User ||--o{ Comment : writes
    User ||--o{ Tweet : posts
    User ||--o{ Reaction : gives
    User ||--o{ WatchHistory : watches
    User ||--o{ WatchLater : queues
    User ||--o{ SavedPlaylist : saves
    User ||--o{ Subscription : subscribes
    User |o--o{ VideoView : generates
    Video ||--o{ Comment : has
    Video ||--o{ Reaction : receives
    Video ||--o{ VideoView : tracked_by
    Video ||--o{ PlaylistVideo : listed_in
    Video ||--o{ WatchHistory : appears_in
    Video ||--o{ WatchLater : appears_in
    Playlist ||--o{ PlaylistVideo : contains
    Playlist ||--o{ SavedPlaylist : saved_as
    Comment ||--o{ Reaction : receives
    Tweet ||--o{ Reaction : receives
```

### Models

| Model | Purpose | Key fields and constraints |
|-------|---------|----------------------------|
| `User` | Accounts and channels | `username` (unique), `email` (unique), `fullname`, `avatar`, `coverImage`, `password` (bcrypt hash), `refreshToken` |
| `Video` | Uploaded videos | `title`, `description`, `videoFile`, `thumbnail`, `duration` (`mm:ss` string), `category`, `isPublished`, `viewCount`, `ownerId` |
| `WatchHistory` | A user's watched videos | `userId`, `videoId`, `watchedAt` |
| `WatchLater` | A user's watch later queue | `userId`, `videoId`, `addedAt` |
| `VideoView` | Individual view events for analytics | `videoId`, `userId` (optional), `ip` (optional), `totalWatchTime`, `createdAt` |
| `Comment` | Comments on videos | `content`, `ownerId`, `videoId` |
| `Reaction` | Likes and dislikes | `reactionType` (`like` or `dislike`), `ownerId`, and one of `videoId`, `commentId` or `tweetId`. Unique per (`ownerId`, target) |
| `Playlist` | User playlists | `name`, `description` (optional), `isPrivate`, `ownerId` |
| `PlaylistVideo` | Videos inside a playlist | `playlistId`, `videoId`, `addedAt`. Unique per (`playlistId`, `videoId`) |
| `SavedPlaylist` | Playlists a user has saved | `userId`, `playlistId`, `savedAt`. Unique per (`userId`, `playlistId`) |
| `Subscription` | Channel subscriptions | `subscriberId`, `channelId`. Unique per (`subscriberId`, `channelId`) |
| `Tweet` | Short text posts | `content`, `ownerId` |

### Working with the schema

```bash
npx prisma migrate dev --name <change-name>   # create + apply a migration locally
npx prisma migrate deploy                     # apply existing migrations (production)
npx prisma generate                           # regenerate the Prisma Client
npx prisma studio                             # browse the data in a web UI
```

## 🔄 Migration from MongoDB

The project originally ran on MongoDB with Mongoose. It was moved to PostgreSQL with Prisma to get enforced relationships (foreign keys), predictable joins and typed queries instead of hand-written aggregation pipelines.

### How the data model changed

| MongoDB (before) | PostgreSQL (now) |
|------------------|------------------|
| `User.watchHistory` (array of video ids) | `WatchHistory` join table with `watchedAt` |
| `User.watchLater` (array of video ids) | `WatchLater` join table with `addedAt` |
| `Playlist.videos` (array of video ids) | `PlaylistVideo` join table |
| `User.savedPlaylists` (array of playlist ids) | `SavedPlaylist` join table |
| `Like` collection | `Reaction` table with a `like` / `dislike` enum |
| `Video.views` (counter) | `Video.viewCount`, plus individual `VideoView` rows |
| Aggregation pipelines (`$lookup`, `$group`, `$facet`) | Prisma queries (`select`, relation filters, `_count`, `groupBy`) and one raw SQL query for random sampling |
| Mongoose model methods and hooks (`save`, password hashing hook) | Plain functions in the controllers (bcrypt hashing, JWT signing) |
| `ObjectId` ids | String ids. Existing records keep their original ids, new records get UUIDs |

### Migration approach

1. Designed the Prisma schema from the existing Mongoose models.
2. Wrote a one-off script (not included in the repository) that read from MongoDB and wrote to PostgreSQL in dependency order: users, videos, playlists, join tables, comments and tweets, reactions, subscriptions, then video views.
3. Reused the original MongoDB ids so that every reference stayed valid without an id-mapping table.
4. Filtered out dangling references that MongoDB had allowed (for example, watch history entries or likes pointing at deleted videos and tweets), since PostgreSQL rejects them.
5. Rewrote each controller to use Prisma, one resource at a time.
6. Developed everything on a separate branch while the MongoDB version stayed live.

### Known limitation

`VideoView` rows used to expire after 30 days through a MongoDB TTL index. PostgreSQL has no equivalent, so cleaning up old views needs a scheduled job (for example a cron task that runs `db.videoView.deleteMany` for rows older than 30 days). This is not set up yet.

## 🔐 Authentication

### JWT Token Flow

1. **Registration/Login**
   - User credentials validated (passwords are hashed with bcrypt in the controller)
   - Access token (short-lived) and refresh token (long-lived) generated
   - Refresh token stored in the database
   - Tokens set as httpOnly cookies and, on login, also returned in the response body

2. **Protected Routes**
   - Client sends the access token as a cookie or in the `Authorization` header
   - Middleware verifies the token signature and expiration
   - The user is loaded from PostgreSQL (without password and refresh token) and attached to `req.user`
   - Request proceeds if valid

3. **Token Refresh**
   - Client calls `/api/v1/users/refresh-token` with the refresh token
   - Server validates it against the token stored in the database
   - New tokens are issued
   - The `/refresh-token` route must stay public, since it is called when the access token has expired

4. **Logout**
   - Refresh token removed from the database
   - Cookies cleared

### Token Claims
```javascript
{
  _id: "user_id",        // the user's id (the claim keeps the name `_id` for backward compatibility)
  email: "user@example.com",
  username: "username",
  iat: 1234567890,
  exp: 1234654290
}
```

## 🛠️ Middleware

### Authentication Middleware (`auth.middleware.js`)

#### `verifyJWT`
- Validates the JWT from cookies or the Authorization header
- Loads the user with Prisma and attaches it to the request as `req.user` (use `req.user.id`)
- Returns 401 if the token is invalid or missing

```javascript
import { verifyJWT } from './middlewares/auth.middleware.js'

router.post('/protected-route', verifyJWT, controller)
```

#### `optionalVerifyJWT`
- Verifies the JWT if present, but doesn't require it
- Allows both authenticated and unauthenticated requests (used by public endpoints that personalize data for logged-in users)

```javascript
router.get('/public-route', optionalVerifyJWT, controller)
```

### Error Middleware (`error.middleware.js`)
- Catches all errors thrown in controllers
- Returns standardized error response
- Logs errors to console

### File Upload Middleware (`multer.middleware.js`)
- Handles `multipart/form-data` requests
- Stores files in `public/temp/` directory
- Supports single and multiple file uploads

```javascript
import { upload } from './middlewares/multer.middleware.js'

// Single file
router.post('/upload', upload.single('avatar'), controller)

// Multiple files
router.post('/upload', upload.fields([
  { name: 'avatar', maxCount: 1 },
  { name: 'coverImage', maxCount: 1 }
]), controller)
```

## 📚 Utilities

### ApiResponse (`utils/apiResponse.js`)
Standardized response format:
```javascript
new ApiResponse(statusCode, data, message)

// Response structure
{
  statusCode: 200,
  data: { /* response data */ },
  message: "Success message",
  success: true
}
```

### ApiError (`utils/apiError.js`)
Custom error class for consistent error handling:
```javascript
throw new ApiError(400, "Error message")

// Returns error response
{
  statusCode: 400,
  message: "Error message",
  success: false
}
```

### asyncHandler (`utils/asyncHandler.js`)
Wrapper to catch async errors without try-catch:
```javascript
const getUser = asyncHandler(async (req, res) => {
  // Errors automatically caught and passed to error middleware
})
```

### Cloudinary Utilities (`utils/cloudinary.js`)
- `uploadOnCloudinary(localFilePath)` - Upload a file to Cloudinary and return the upload result
- `deleteFromCloudinary(url, resourceType)` - Delete a file by its Cloudinary URL (`resourceType` is `"image"` or `"video"`). Returns `true` on success and `false` on failure

## 📦 Scripts

### Available Scripts

```bash
# Start development server with Nodemon
npm run dev

# Prisma
npx prisma generate          # Regenerate the Prisma Client after schema changes
npx prisma migrate dev       # Create and apply a migration (development)
npx prisma migrate deploy    # Apply migrations (production)
npx prisma studio            # Browse and edit data in the browser

# Install dependencies
npm install
```

### Development Tips

- Use Nodemon for auto-restart on file changes. It does not watch `.env`, so restart it after changing environment variables
- Check the backend terminal for the stack trace when a request returns 500
- Use Prisma Studio or the Neon console for database inspection
- Test endpoints with Postman or cURL

## 🐛 Troubleshooting

### Database Connection Errors

**Error:** `client password must be a string` or `password authentication failed`

**Solutions:**
- Check that `.env` contains a single, clean `DIRECT_URL="postgresql://..."` line (no second variable name or extra characters inside the value)
- Copy a fresh connection string from the Neon console (choose the right branch, role and database, and make sure the password is shown)
- Run the server from the `Backend` folder so `.env` is found
- Check that the variable isn't already set in your system environment, because `dotenv` does not override existing variables
- Restart Nodemon after editing `.env`

The server logging `Postgres connected` does not prove the credentials are valid. The first real query is what fails when they are wrong, which shows up as 500 errors on every request.

### Prisma Errors

**Error:** `Unknown argument ...` when calling a Prisma method

**Solutions:**
- The generated client is out of date with `schema.prisma`. Run `npx prisma migrate dev` (or `npx prisma generate`) and restart the server
- Check the field name against `schema.prisma`

**Error:** `Foreign key constraint violated` (`P2003`)

**Solutions:**
- The record you are linking to doesn't exist (for example a wrong `videoId`)

**Error:** `Unique constraint failed` (`P2002`)

**Solutions:**
- The record already exists (duplicate username or email, an already saved playlist, an already added video)

### Slow First Request After Idle

Neon free-tier databases suspend when idle, so the first query after a pause can be slow or time out. Retrying works.

### Cloudinary Upload Fails

**Error:** `Invalid Cloudinary credentials`

**Solutions:**
- Verify `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- Check Cloudinary dashboard for correct values
- Ensure account isn't over quota
- Verify file size limits

### JWT Token Errors

**Error:** `JsonWebTokenError: invalid token` or `invalid signature`

**Solutions:**
- Verify `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET` are set and match the ones used to sign the token
- Check the token isn't corrupted during transmission
- Ensure the token hasn't expired
- Verify Authorization header format: `Bearer <token>`

### Port Already in Use

**Error:** `Error: listen EADDRINUSE :::8000`

**Solutions:**
```bash
# macOS / Linux
lsof -i :8000
kill -9 <PID>

# Windows (PowerShell)
netstat -ano | findstr :8000
taskkill /PID <PID> /F
```

### CORS Errors

**Error:** `Access to XMLHttpRequest blocked by CORS policy`

**Solutions:**
- Verify `CORS_ORIGIN` matches frontend URL
- Check frontend is making requests to correct backend URL
- Ensure cookies are sent with `withCredentials: true`

## 📖 Learning Resources

- [Express.js Documentation](https://expressjs.com/)
- [Prisma Documentation](https://www.prisma.io/docs)
- [Neon Documentation](https://neon.tech/docs)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [JWT Documentation](https://jwt.io/)
- [Cloudinary API](https://cloudinary.com/documentation)

## 🤝 Contributing

1. Follow project structure conventions
2. Use async/await with asyncHandler wrapper
3. Return standardized ApiResponse
4. Include proper error handling
5. When changing the data model, edit `prisma/schema.prisma` and commit the generated migration
6. Add JSDoc comments for complex functions

## 📝 License

ISC License - See project root for details

---

**Built with ❤️ for learning full-stack development**
