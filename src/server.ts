import express from "express";
import { createServer } from "http";
import { Server, Socket } from "socket.io";
import { v4 as uuidv4 } from "uuid";

import { WORDS } from "./words";

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
    allowedHeaders: ["my-custom-header"],
    credentials: true,
  },
});

app.get("/words", (req, res) => {
  res.send({ words: WORDS });
});

interface PlayerState {
  id: string;
  currentWordIndex: number;
  currentWord: string;
  isFinished: boolean;
  username: string;
}

class GameManager {
  private players: Map<string, PlayerState> = new Map();
  private gameInProgress: boolean = false;

  addPlayer(username: string): PlayerState {
    const player: PlayerState = {
      id: uuidv4(),
      currentWordIndex: 0,
      currentWord: "",
      isFinished: false,
      username,
    };
    this.players.set(player.id, player);
    return player;
  }

  updatePlayerState(
    playerId: string,
    updates: Partial<PlayerState>,
  ): PlayerState {
    const player = this.players.get(playerId);
    if (!player) throw new Error("Player not found");

    const updatedPlayer = { ...player, ...updates };
    this.players.set(playerId, updatedPlayer);

    // Check if game is over
    if (updatedPlayer.isFinished) {
      this.gameInProgress = false;
    }

    return updatedPlayer;
  }

  getPlayers(): PlayerState[] {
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

  isGameInProgress(): boolean {
    return this.gameInProgress;
  }
}

const gameManager = new GameManager();

io.on("connection", (socket: Socket) => {
  console.log("New client connected");

  socket.on("joinGame", (data: { username: string }) => {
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

  socket.on("updatePlayerState", (playerState: PlayerState) => {
    const updatedPlayer = gameManager.updatePlayerState(
      playerState.id,
      playerState,
    );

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
