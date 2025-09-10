import { Server, Socket } from "socket.io";

export class Match {
  private id: string;
  private winner: string | undefined;
  private players: Map<string, Socket> = new Map();
  private io: Server;

  constructor(ioServer: Server, socket1: Socket, socket2: Socket) {
    this.io = ioServer;
    this.id = socket1.id + "-" + socket2.id;
    this.players.set(socket1.id, socket1);
    this.players.set(socket2.id, socket2);
  }

  setWinner(winnerId: string) {
    if (!this.winner) {
      this.winner = winnerId;
      this.io.to(this.id).emit("winner", winnerId);
      return;
    }
  }

  getId() {
    return this.id;
  }
}
