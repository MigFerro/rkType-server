import express from "express";
import { createServer } from "http";
//import { v4 as uuidv4 } from "uuid";

import { WORDS } from "./words";
import { SocketManager } from "./SocketManager";

const app = express();
const httpServer = createServer(app);
const socketManager = new SocketManager(httpServer);

app.get("/words", (req, res) => {
  res.send({ words: WORDS });
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
