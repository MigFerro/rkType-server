import { Server, Socket } from "socket.io";
import { Server as HTTPServer } from "http";
import { GameManager } from "./GameManager";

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

export class rkTypeIOServer {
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
      //console.log("New client connected");

      socket.on("joinPool", (a: string) => {
        //console.log(a, "pool");
        this.gameManager.addToPool(socket);
      });

      socket.on("cursorIndex", (matchId: string, newPos: number) => {
        const match = this.gameManager.getMatch(matchId);
        if (match) {
          match.updateAdvCursorPos(socket.id, newPos);
        }
      });

      socket.on("finished", (matchId: string) => {
        const match = this.gameManager.getMatch(matchId);
        if (match) {
          match.setWinner(socket.id);
        }
      });

      socket.on("disconnect", () => {
        //console.log("Client disconnected");
        this.gameManager.removePlayerFromPool(socket.id);
      });
    });
  }
}
