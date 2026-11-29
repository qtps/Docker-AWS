import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { YSocketIO } from "y-socket.io/dist/server";

const app = express();
app.set("json spaces", 2);

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

const ySocketIO = new YSocketIO(io);
ySocketIO.initialize();

// Health check endpoints
app.get("/", (req, res) => {
  res.json({ message: "Hello from the backend!", success: true });
});

app.get("/health", (req, res) => {
  res.json({ message: "Server is healthy!", success: true });
});

httpServer.listen(3000, () => {
  console.log("Server is running on port 3000");
});