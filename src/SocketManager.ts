import { Server, Socket } from "socket.io";
import { Server as HTTPServer } from "http";
import { GameManager } from "./GameManager";

interface JoinMatchCallback {
  status: string;
}

interface ServerToClientEvents {
  noArg: () => void;
  waitingForMatch: () => void;
  matchCreated: (matchId: string) => void;
  winner: (winnerId: string) => void;
  withAck: (a: string, callback: (res: JoinMatchCallback) => void) => void;
}

interface ClientToServerEvents {
  lookingForMatch: () => void;
  disconnect: () => void;
  gameOver: (a: string) => void;

  withAck: (a: string, callback: (res: string) => void) => void;
}

export class SocketManager {
  private io: Server;
  private gameManager: GameManager;

  constructor(httpServer: HTTPServer) {
    this.io = new Server<ClientToServerEvents, ServerToClientEvents>(
      httpServer,
      {
        cors: {
          origin: "*",
          methods: ["GET", "POST"],
        },
      },
    );

    this.gameManager = new GameManager(this.io);

    this.setup();
  }

  // Sets up all the actions when receiving input from socket
  setup() {
    this.io.on("connection", (socket: Socket) => {
      //console.log("connected");

      socket.on("lookingForMatch", () => {
        this.gameManager.addPlayerToPool(socket);
      });

      socket.on("gameOver", (matchId: string) => {
        const match = this.gameManager.getMatch(matchId);
        if (match) {
          match.setWinner(socket.id);
        }
      });

      socket.on("disconnect", () => {
        this.gameManager.removePlayerFromPool(socket.id);
      });
    });
  }
}
