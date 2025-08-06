# 🎥📝 VideoTweet Backend API

This project is a backend system combining the core features of YouTube (video upload, likes, comments, subscriptions) and Twitter (tweeting, commenting) into a single RESTful API using Node.js and MongoDB. It is designed to support scalable user-generated content systems.

## 🚀 Features

- ✅ **User Registration & Login** using JWT Authentication  
- 📹 **Video Upload & Management** with support for cloud and local storage  
- 📝 **Tweet Posting** for microblog-style updates  
- 💬 **Commenting System** on both videos and tweets  
- 👍 **Like/Dislike** mechanism  
- 🔔 **User Subscriptions** (Follow system)  
- ✏️ **Full CRUD operations** for users, videos, tweets, and comments  
- 🔒 **Middleware for Authentication & Authorization**

## 🛠️ Tech Stack

- **Backend:** Node.js, Express.js  
- **Database:** MongoDB + Mongoose  
- **Auth:** JWT  
- **File Upload:** Multer + Cloudinary  
- **Environment Config:** dotenv

## 🔧 Project Structure



## ⚙️ Setup & Installation

```bash
git clone https://github.com/your-username/videotweet-backend.git
cd videotweet-backend
npm install
npm run dev


PORT=5000
MONGO_URI=your_mongo_db_uri
JWT_SECRET=your_jwt_secret
CLOUDINARY_CLOUD_NAME=your_name
CLOUDINARY_API_KEY=your_key
CLOUDINARY_API_SECRET=your_secret
