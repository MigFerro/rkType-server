"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = require("http");
//import { v4 as uuidv4 } from "uuid";
const words_1 = require("./words");
const SocketManager_1 = require("./SocketManager");
const app = (0, express_1.default)();
const httpServer = (0, http_1.createServer)(app);
const socketManager = new SocketManager_1.SocketManager(httpServer);
app.get("/words", (req, res) => {
    res.send({ words: words_1.WORDS });
});
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
