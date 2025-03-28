import express from "express";
import { createServer } from "http";
import { Server, Socket } from "socket.io";
import { v4 as uuidv4 } from "uuid";

import { WORDS } from "./words";

interface JoinMatchCallback {
  status: string;
}

interface ServerToClientEvents {
  noArg: () => void;
  match: (matchId: string) => void;
  winner: (winnerId: string) => void;
  withAck: (a: string, callback: (res: JoinMatchCallback) => void) => void;
}

interface ClientToServerEvents {
  noArg: () => void;
  basicEmit: (a: string) => void;
  withAck: (a: string, callback: (res: string) => void) => void;
}

const app = express();
const httpServer = createServer(app);

app.get("/words", (req, res) => {
  res.send({ words: WORDS });
});

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

class Match {
  private id: string;
  private winner: string | undefined;
  private players: Map<string, Socket> = new Map();

  constructor(socket1: Socket, socket2: Socket) {
    this.id = socket1.id + "-" + socket2.id;
    this.players.set(socket1.id, socket1);
    this.players.set(socket2.id, socket2);
  }

  updateAdvCursorPos(advSocketId: string, newPos: number) {
    Array.from(this.players.values())
      .filter((s) => s.id !== advSocketId)
      .map((s) => s.emit("advCursorIndex", newPos));
  }

  setWinner(winnerId: string) {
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
  private pool: Map<string, Socket> = new Map();
  private matches: Map<string, Match> = new Map();

  createMatch(player1: Socket, player2: Socket) {
    const match = new Match(player1, player2);
    const matchId = match.getId();
    this.matches.set(matchId, match);

    [player1, player2].map((p) => p.join(matchId));
    io.to(matchId).emit("match", matchId);
  }

  getMatch(matchId: string) {
    return this.matches.get(matchId);
  }

  addToPool(player: Socket) {
    this.pool.set(player.id, player);
    player.emit("inPool");

    while (this.pool.size >= 2) {
      console.log("2 players ready to start game");
      const keys = this.pool.keys();
      const chosenKeys = [keys.next().value, keys.next().value];

      const players: Socket[] = [];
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

  removePlayerFromPool(socketId: string) {
    if (this.pool.has(socketId)) {
      this.pool.delete(socketId);
      console.log(this.pool.keys());
      console.log("pool has: ", this.pool.size, " players");
    }
  }
}

const gameManager: GameManager = new GameManager();

io.on("connection", (socket: Socket) => {
  console.log("New client connected");

  socket.on("joinPool", (a: string) => {
    console.log(a, "pool");
    gameManager.addToPool(socket);
  });

  socket.on("cursorIndex", (matchId: string, newPos: number) => {
    const match = gameManager.getMatch(matchId);
    if (match) {
      match.updateAdvCursorPos(socket.id, newPos);
    }
  });

  socket.on("finished", (matchId: string) => {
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
