# Cloud-Native Real-Time Chat Application

This project is a simple real-time chat application built with Node.js, Express, and Socket.IO. It is intentionally lightweight so it can later be extended with Kubernetes deployment, monitoring, dashboards, and auto-scaling.

## Features

- Real-time messaging with WebSocket communication
- Usernames for each participant
- Join and leave notifications
- Health endpoint for deployment checks
- Frontend served by the Node.js backend

## Run locally

1. Install dependencies:
   `npm install`
2. Start the server:
   `npm start`
3. Open:
   `http://localhost:3000`

## Health check

Visit `http://localhost:3000/health` to see the application status and message count.
