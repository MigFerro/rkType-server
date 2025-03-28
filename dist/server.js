"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const words_1 = require("./words");
const app = (0, express_1.default)();
const httpServer = (0, http_1.createServer)(app);
app.get("/words", (req, res) => {
    res.send({ words: words_1.WORDS });
});
const io = new socket_io_1.Server(httpServer, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"],
    },
});
class Match {
    constructor(socket1, socket2) {
        this.players = new Map();
        this.id = socket1.id + "-" + socket2.id;
        this.players.set(socket1.id, socket1);
        this.players.set(socket2.id, socket2);
    }
    updateAdvCursorPos(advSocketId, newPos) {
        Array.from(this.players.values())
            .filter((s) => s.id !== advSocketId)
            .map((s) => s.emit("advCursorIndex", newPos));
    }
    setWinner(winnerId) {
        if (!this.winner) {
            this.winner = winnerId;
            io.to(this.id).emit("winner", winnerId);
            console.log("winner is: ", winnerId);
            return;
        }
    }
    getId() {
        return this.id;
    }
}
class GameManager {
    constructor() {
        this.pool = new Map();
        this.matches = new Map();
    }
    createMatch(player1, player2) {
        const match = new Match(player1, player2);
        const matchId = match.getId();
        this.matches.set(matchId, match);
        [player1, player2].map((p) => p.join(matchId));
        io.to(matchId).emit("match", matchId);
    }
    getMatch(matchId) {
        return this.matches.get(matchId);
    }
    addToPool(player) {
        this.pool.set(player.id, player);
        player.emit("inPool");
        while (this.pool.size >= 2) {
            console.log("2 players ready to start game");
            const keys = this.pool.keys();
            const chosenKeys = [keys.next().value, keys.next().value];
            const players = [];
            chosenKeys.forEach((k) => {
                if (k) {
                    const s = this.pool.get(k);
                    if (s) {
                        players.push(s);
                        this.pool.delete(k);
                    }
                }
            });
            if (players.length === 2) {
                this.createMatch(players[0], players[1]);
            }
        }
    }
    removePlayerFromPool(socketId) {
        if (this.pool.has(socketId)) {
            this.pool.delete(socketId);
            console.log(this.pool.keys());
            console.log("pool has: ", this.pool.size, " players");
        }
    }
}
const gameManager = new GameManager();
io.on("connection", (socket) => {
    console.log("New client connected");
    socket.on("joinPool", (a) => {
        console.log(a, "pool");
        gameManager.addToPool(socket);
    });
    socket.on("cursorIndex", (matchId, newPos) => {
        const match = gameManager.getMatch(matchId);
        if (match) {
            match.updateAdvCursorPos(socket.id, newPos);
        }
    });
    socket.on("finished", (matchId) => {
        const match = gameManager.getMatch(matchId);
        if (match) {
            match.setWinner(socket.id);
        }
    });
    socket.on("disconnect", () => {
        console.log("Client disconnected");
        gameManager.removePlayerFromPool(socket.id);
    });
});
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
