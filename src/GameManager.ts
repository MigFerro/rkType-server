import { Server, Socket } from "socket.io";
import { Match } from "./Match";

export class GameManager {
  private io: Server;
  private pool: Map<string, Socket> = new Map();
  private matches: Map<string, Match> = new Map();

  constructor(ioServer: Server) {
    this.io = ioServer;
  }

  createMatch(player1: Socket, player2: Socket) {
    const match = new Match(this.io, player1, player2);
    const matchId = match.getId();
    this.matches.set(matchId, match);

    [player1, player2].map((p) => p.join(matchId));
    this.io.to(matchId).emit("matchCreated", matchId);
  }

  getMatch(matchId: string) {
    return this.matches.get(matchId);
  }

  addPlayerToPool(player: Socket) {
    this.pool.set(player.id, player);
    player.emit("waitingForMatch");

    while (this.pool.size >= 2) {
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
    }
  }
}
