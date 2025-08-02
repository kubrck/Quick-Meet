# 🚀 QuickMeet – Lightweight Video Calling + Scheduling App

A full-stack web application for instant video meetings and scheduling with real-time chat capabilities.

## ✨ Features

- **🔐 Authentication**: JWT-based user authentication
- **📹 Video Calls**: WebRTC peer-to-peer video/audio communication with STUN integration
- **💬 Real-time Chat**: Socket.io-powered in-meeting chat
- **📅 Meeting Scheduling**: Create and manage scheduled meetings
- **📊 Dashboard**: View upcoming and past meetings
- **🔗 Share Links**: Easy meeting link sharing

## 🛠️ Tech Stack

- **Frontend**: React, Tailwind CSS, Socket.io Client
- **Backend**: Node.js, Express, Socket.io
- **Database**: MongoDB
- **Authentication**: JWT
- **Video**: WebRTC with STUN/TURN support
- **Real-time**: Socket.io

## 🚀 Quick Start

### Prerequisites

- Node.js (v16 or higher)
- MongoDB (local or MongoDB Atlas)
- npm or yarn

### Installation

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd quickmeet
   ```

2. **Install dependencies**

   ```bash
   # Install backend dependencies
   cd server
   npm install

   # Install frontend dependencies
   cd ../client
   npm install
   ```

3. **Environment Setup**

   Create `.env` file in the server directory:

   ```env
   MONGODB_URI=mongodb://localhost:27017/quickmeet
   JWT_SECRET=your_jwt_secret_here
   PORT=5000
   ```

4. **Start the application**

   ```bash
   # Start backend (from server directory)
   npm run dev

   # Start frontend (from client directory)
   npm start
   ```

5. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000

## 📁 Project Structure

```
quickmeet/
├── client/                  # React Frontend
│   ├── src/
│   │   ├── components/      # Reusable components
│   │   ├── pages/          # Page components
│   │   ├── context/        # React context
│   │   ├── hooks/          # Custom hooks
│   │   └── utils/          # Utility functions
│   └── public/
├── server/                  # Express Backend
│   ├── routes/             # API routes
│   ├── controllers/        # Route controllers
│   ├── models/             # MongoDB models
│   ├── middleware/         # Custom middleware
│   └── socket.js           # Socket.io configuration
└── README.md
```

## 🔧 API Endpoints

### Authentication

- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user (protected)

### Meetings

- `POST /api/meetings` - Create a new meeting
- `GET /api/meetings` - Get user's meetings
- `GET /api/meetings/:id` - Get specific meeting
- `DELETE /api/meetings/:id` - Delete meeting

## 🎥 Video Room Features

- **WebRTC Peer Connection**: Direct peer-to-peer video/audio with STUN integration
- **Socket.io Signaling**: Handles offer/answer and ICE candidates for 5-10 participants
- **Real-time Chat**: Instant messaging during calls
- **Screen Sharing**: Share your screen with participants
- **Mute/Unmute**: Control audio during calls

## 📅 Meeting Management

- **Instant Meetings**: Start a meeting immediately
- **Scheduled Meetings**: Plan meetings for future dates
- **Meeting Links**: Share unique URLs for easy access
- **Dashboard**: View all your meetings in one place

## 🔒 Security Features

- JWT token authentication
- Protected API routes
- Secure WebRTC connections with NAT traversal support
- Input validation and sanitization

## 🏗️ Architecture & STUN Integration

### WebRTC Architecture for 5-10 Participants

The application is architected to support 5-10 concurrent participants per room with the following optimizations:

- **STUN Server Integration**: Multiple Google STUN servers for NAT traversal
- **ICE Candidate Pool**: Optimized pool size of 10 for efficient connection establishment
- **Modular Peer Connections**: Each participant maintains individual peer connections
- **Scalable Signaling**: Socket.io handles offer/answer exchange and ICE candidate relay
- **Future-Ready**: Architecture supports easy TURN server integration for restrictive networks

### STUN Configuration

```javascript
const rtcConfiguration = {
  iceServers: [
    {
      urls: [
        "stun:stun.l.google.com:19302",
        "stun:stun1.l.google.com:19302",
        "stun:stun2.l.google.com:19302",
        "stun:stun3.l.google.com:19302",
        "stun:stun4.l.google.com:19302",
      ],
    },
  ],
  iceCandidatePoolSize: 10,
  bundlePolicy: "max-bundle",
  rtcpMuxPolicy: "require",
};
```

### Performance Optimizations

- **Connection State Management**: Efficient peer connection lifecycle handling
- **Media Stream Optimization**: Automatic track replacement for screen sharing
- **Error Handling**: Robust error recovery for connection failures
- **Resource Cleanup**: Proper cleanup of media streams and peer connections

### Future TURN Implementation Ready

The application is designed for easy TURN server integration to handle restrictive network environments:

```javascript
// Simply uncomment and configure TURN servers in rtcConfiguration
const rtcConfiguration = {
  iceServers: [
    {
      urls: [
        "stun:stun.l.google.com:19302",
        "stun:stun1.l.google.com:19302",
        "stun:stun2.l.google.com:19302",
        "stun:stun3.l.google.com:19302",
        "stun:stun4.l.google.com:19302",
      ],
    },
    // Easy TURN server integration - just uncomment and configure
    {
      urls: "turn:your-turn-server.com:3478",
      username: "your_username",
      credential: "your_password",
    },
  ],
  iceCandidatePoolSize: 10,
  bundlePolicy: "max-bundle",
  rtcpMuxPolicy: "require",
};
```

**Benefits of TURN Integration:**

- **Corporate Networks**: Bypass strict firewall policies
- **Mobile Networks**: Handle carrier-grade NAT restrictions
- **Global Connectivity**: Ensure connections across different network types
- **Fallback Support**: Automatic fallback when STUN fails

## 🚀 Deployment

1. Build the React app: `npm run build`
2. Deploy the `build` folder to your hosting platform

### Backend (Render/Railway)

1. Set environment variables
2. Deploy the server directory
3. Update frontend API base URL

### Database (MongoDB Atlas)

1. Create a MongoDB Atlas cluster
2. Update the `MONGODB_URI` environment variable

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

---

**Built with ❤️ using React, Node.js, and WebRTC with STUN integration**
