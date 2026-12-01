# PeerPal 🤝

> A modern full-stack peer collaboration, real-time communication, and networking platform.

PeerPal connects students and peers to collaborate on projects, find study partners, manage shared rides, find roommates, and communicate in real-time through instant messaging and group discussions.

---

## 🌟 Features

- **⚡ Real-Time Chat & Group Messaging**: Instant direct messages and group chats powered by Socket.io, with real-time notifications, typing indicators, and media attachments.
- **🔐 Secure Authentication**: Robust JWT-based authentication with bcrypt password hashing, cookie sessions, and email OTP verification.
- **📚 Peer Learning & Collaboration**: Create and browse learning requests, discover study partners, and join peer project teams.
- **🚗 Ride Sharing**: Coordinate and share rides with trusted peers, track available seats, and manage requests.
- **🏠 Roommate Finder**: Post and discover peer roommate listings with custom preferences and filter.
- **📊 Admin Dashboard**: Dedicated administrative panel for user management, message moderation, and platform statistics.

---

## 🛠️ Tech Stack

### **Frontend (`PeerPal-main`)**
- **Framework**: React 18 with TypeScript
- **State Management**: Redux Toolkit & RTK Query
- **Styling**: Styled Components, Lucide React icons, Framer Motions
- **Networking**: Axios, Socket.io-client
- **UI Components**: React Hot Toast, Chart.js

### **Backend (`PeerPal-Backend`)**
- **Runtime**: Node.js (ES Modules)
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Real-Time Engine**: Socket.io
- **File Storage**: Cloudinary & Multer
- **Email Service**: Resend & React Email

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- MongoDB (running locally or MongoDB Atlas URI)
- npm or yarn

### 1. Clone the repository
```bash
git clone https://github.com/ayush-00001/PeerPal.git
cd PeerPal
```

### 2. Backend Setup
```bash
cd PeerPal-Backend
npm install
cp .env.example .env
# Update .env with your MongoDB URI and JWT secrets
npm run dev
```

### 3. Frontend Setup
```bash
cd ../PeerPal-main
npm install
npm start
```

The application will be running at `http://localhost:3000` connected to backend at `http://localhost:5000`.

---

## 📂 Project Structure

```
PeerPal/
├── PeerPal-Backend/       # Express.js REST API & Socket.io server
│   ├── constants/         # App constants & socket event definitions
│   ├── controllers/       # Route request handlers
│   ├── emails/            # React-Email templates
│   ├── middlewares/       # Auth, error, and file upload middlewares
│   ├── models/            # Mongoose schemas
│   ├── routes/            # API endpoints
│   ├── utils/             # Helper utilities
│   └── app.js             # Server entry point
│
├── PeerPal-main/          # React + TypeScript single-page application
│   ├── public/            # Static assets
│   └── src/
│       ├── components/    # Reusable UI components & layouts
│       ├── constants/     # Client constants & event names
│       ├── lib/           # Utility functions & helpers
│       ├── pages/         # Page components & views
│       ├── redux/         # RTK stores, slices, and API definitions
│       ├── types/         # TypeScript definitions
│       └── App.tsx        # Application routes & shell
│
├── .gitignore             # Root git ignore
└── README.md              # Documentation
```

---

## 📄 License
This project is open-source and available under the [MIT License](LICENSE).
