"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const uuid_1 = require("uuid");
const words_1 = require("./words");
const app = (0, express_1.default)();
const httpServer = (0, http_1.createServer)(app);
const io = new socket_io_1.Server(httpServer, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"],
        allowedHeaders: ["my-custom-header"],
        credentials: true,
    },
});
app.get("/words", (req, res) => {
    res.send({ words: words_1.WORDS });
});
class GameManager {
    constructor() {
        this.players = new Map();
        this.gameInProgress = false;
    }
    addPlayer(username) {
        const player = {
            id: (0, uuid_1.v4)(),
            currentWordIndex: 0,
            currentWord: "",
            isFinished: false,
            username,
        };
        this.players.set(player.id, player);
        return player;
    }
    updatePlayerState(playerId, updates) {
        const player = this.players.get(playerId);
        if (!player)
            throw new Error("Player not found");
        const updatedPlayer = Object.assign(Object.assign({}, player), updates);
        this.players.set(playerId, updatedPlayer);
        // Check if game is over
        if (updatedPlayer.isFinished) {
            this.gameInProgress = false;
        }
        return updatedPlayer;
    }
    getPlayers() {
        return Array.from(this.players.values());
    }
    startGame() {
        this.gameInProgress = true;
        // Reset all players
        this.players.forEach((player) => {
            player.currentWordIndex = 0;
            player.currentWord = "";
            player.isFinished = false;
        });
    }
    isGameInProgress() {
        return this.gameInProgress;
    }
}
const gameManager = new GameManager();
io.on("connection", (socket) => {
    console.log("New client connected");
    socket.on("joinGame", (data) => {
        if (gameManager.isGameInProgress()) {
            socket.emit("error", "Game is already in progress");
            return;
        }
        const player = gameManager.addPlayer(data.username);
        // Broadcast updated player list to all clients
        io.emit("gameState", {
            players: gameManager.getPlayers(),
        });
        // Send the player their own state
        socket.emit("playerUpdate", player);
    });
    socket.on("startGame", () => {
        const players = gameManager.getPlayers();
        if (players.length < 2) {
            socket.emit("error", "Not enough players");
            return;
        }
        gameManager.startGame();
        io.emit("gameState", { players: gameManager.getPlayers() });
    });
    socket.on("updatePlayerState", (playerState) => {
        const updatedPlayer = gameManager.updatePlayerState(playerState.id, playerState);
        // Broadcast updated player state to all clients
        io.emit("playerUpdate", updatedPlayer);
        // Check if game is over
        if (updatedPlayer.isFinished) {
            io.emit("gameOver", updatedPlayer.id);
        }
    });
    socket.on("disconnect", () => {
        console.log("Client disconnected");
    });
});
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
