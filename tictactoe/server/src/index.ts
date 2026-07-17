import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";
import { createRoom, generateRoomCode, getRoom, findRoomByPlayerId, initRooms, incrementGamesCompleted, getAllRooms, totalRoomsCreatedEver, totalGamesCompletedEver, deleteRoom } from "./roomManager";
import { calcWinner, calcOverallWinner, getOpenBoards, createInitialGameState, getRandomDare } from "./gameLogic";
import { ChatMessage, Symbol, Tier, DareStatus, Room, SubBoardResult } from "./types";
import { saveRoomToDB } from "./db";

const app = express();
app.use(cors());
app.use(express.json());

// Admin Auth Middleware
const adminAuthMiddleware = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== "string") {
    res.setHeader("WWW-Authenticate", 'Basic realm="Admin Portal"');
    res.status(401).send("Authentication required");
    return;
  }

  try {
    const parts = authHeader.split(" ");
    if (parts.length !== 2 || parts[0].toLowerCase() !== "basic") {
      res.setHeader("WWW-Authenticate", 'Basic realm="Admin Portal"');
      res.status(401).send("Invalid credentials format");
      return;
    }

    const credentials = Buffer.from(parts[1], "base64").toString("ascii").split(":");
    if (credentials.length !== 2) {
      res.setHeader("WWW-Authenticate", 'Basic realm="Admin Portal"');
      res.status(401).send("Invalid credentials format");
      return;
    }

    const user = credentials[0];
    const pass = credentials[1];

    const expectedUser = process.env.ADMIN_USERNAME || "admin";
    const expectedPass = process.env.ADMIN_PASSWORD || "adminpassword";

    if (user === expectedUser && pass === expectedPass) {
      next();
    } else {
      res.setHeader("WWW-Authenticate", 'Basic realm="Admin Portal"');
      res.status(401).send("Invalid credentials");
    }
  } catch (err) {
    res.setHeader("WWW-Authenticate", 'Basic realm="Admin Portal"');
    res.status(401).send("Error validating credentials");
  }
};

// Admin Routes
app.get("/api/admin/rooms", adminAuthMiddleware, (req, res) => {
  const roomsList = getAllRooms();

  let activePlayersCount = 0;
  const mappedRooms = roomsList.map(room => {
    activePlayersCount += room.players.length;

    const gamesInRoom = room.gameState.scores.X + room.gameState.scores.O;

    return {
      code: room.code,
      players: room.players.map(p => ({ id: p.id, symbol: p.symbol })),
      tier: room.gameState.tier,
      scores: room.gameState.scores,
      winner: room.gameState.winner,
      messagesCount: room.messages.length,
      lastActivity: room.lastActivity,
      currentTurn: room.gameState.currentTurn,
      gamesPlayed: gamesInRoom,
      gameState: room.gameState,
      messages: room.messages
    };
  });

  res.json({
    activeRoomsCount: roomsList.length,
    activePlayersCount,
    lifetimeRoomsCreated: totalRoomsCreatedEver,
    lifetimeGamesCompleted: totalGamesCompletedEver,
    rooms: mappedRooms
  });
});

app.delete("/api/admin/rooms/:code", adminAuthMiddleware, (req, res) => {
  const code = req.params.code as string;
  const room = getRoom(code);
  if (!room) {
    return res.status(404).json({ error: "Room not found" });
  }

  // Notify players in the room via Socket.io
  io.to(code).emit("error", { message: "This room has been terminated by an administrator." });

  // Force clients in the room to leave
  const socketsInRoom = io.sockets.adapter.rooms.get(code);
  if (socketsInRoom) {
    for (const socketId of socketsInRoom) {
      const socket = io.sockets.sockets.get(socketId);
      if (socket) {
        socket.leave(code);
      }
    }
  }

  // Delete the room
  deleteRoom(code);

  console.log(`Room ${code} terminated by admin`);
  res.json({ success: true, message: `Room ${code} successfully terminated` });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const saveRoom = (room: Room) => {
  saveRoomToDB(room);
};

io.on("connection", (socket) => {
  console.log("A user connected:", socket.id);

  socket.on("create_room", async () => {
    const code = generateRoomCode();
    const room = await createRoom(code);
    room.players.push({ id: socket.id, symbol: "X" });
    await saveRoomToDB(room);
    socket.join(code);
    socket.emit("room_created", { code, symbol: "X" });
    console.log(`Room created: ${code} by ${socket.id}`);
  });

  socket.on("set_tier", ({ code, tier }: { code: string, tier: Tier }) => {
    const room = getRoom(code);
    if (!room) return;
    room.gameState.tier = tier;
    saveRoom(room);
    io.to(code).emit("game_update", room.gameState);
  });

  socket.on("join_room", ({ code }: { code: string }) => {
    const room = getRoom(code);
    if (!room) {
      socket.emit("error", { message: "Room not found" });
      return;
    }
    if (room.players.length >= 2) {
      socket.emit("error", { message: "Room is full" });
      return;
    }

    const symbol: Symbol = "O";
    room.players.push({ id: socket.id, symbol });
    saveRoom(room);
    socket.join(code);
    socket.emit("room_joined", { code, symbol, boards: room.gameState.boards });

    // Notify the creator
    socket.to(code).emit("player_joined");

    // Send initial game state to the joining player
    socket.emit("game_update", room.gameState);

    console.log(`User ${socket.id} joined room ${code} as ${symbol}`);
  });

  socket.on("make_move", ({ boardIdx, cellIdx }: { boardIdx: number, cellIdx: number }) => {
    const room = findRoomByPlayerId(socket.id);
    if (!room) return;

    const player = room.players.find(p => p.id === socket.id);
    if (!player) return;

    const { gameState } = room;

    const openBoards = getOpenBoards(gameState.activeBoard, gameState.subResults);

    if (
      gameState.winner ||
      !openBoards.has(boardIdx) ||
      gameState.boards[boardIdx][cellIdx] ||
      gameState.currentTurn !== player.symbol
    ) {
      return;
    }

    // Place the mark
    gameState.boards[boardIdx][cellIdx] = player.symbol;

    // Check if that sub-board is now decided
    const res = calcWinner(gameState.boards[boardIdx]);
    if (res) {
      gameState.subResults[boardIdx] = res;
    }

    // Record history and lastMove
    gameState.history.push({ boardIdx, cellIdx, player: player.symbol });
    gameState.lastMove = { boardIdx, cellIdx };

    // Check overall game status
    const overall = calcOverallWinner(gameState.subResults);
    if (overall) {
      const isNewWinner = !gameState.winner;
      gameState.winner = overall.player;
      gameState.winningIndices = overall.line;

      if (overall.player && overall.player !== "draw") {
        const loser = overall.player === "X" ? "O" : "X";
        gameState.dareFor = loser;
        gameState.currentDare = "";
        gameState.dareSent = false;
        // Increment winner's score immediately when determined
        if (isNewWinner) {
          gameState.scores[overall.player] += 1;
          incrementGamesCompleted();
        }
      } else if (overall.player === "draw" && isNewWinner) {
        incrementGamesCompleted();
      }
    }

    // Determine next active board
    gameState.activeBoard = gameState.subResults[cellIdx] ? null : cellIdx;

    // Flip turn
    gameState.currentTurn = player.symbol === "X" ? "O" : "X";

    saveRoom(room);
    io.to(room.code).emit("game_update", gameState);
  });

  socket.on("undo_move", () => {
    const room = findRoomByPlayerId(socket.id);
    if (!room) return;

    const { gameState } = room;
    if (gameState.history.length === 0 || gameState.winner) return;

    const prev = gameState.history.slice(0, -1);
    const nb = Array.from({ length: 9 }, () => Array(9).fill(null));
    const nr: (SubBoardResult | null)[] = Array(9).fill(null);
    let last: { boardIdx: number; cellIdx: number } | null = null;
    for (const item of prev) {
      nb[item.boardIdx][item.cellIdx] = item.player;
      const r = calcWinner(nb[item.boardIdx]);
      if (r) nr[item.boardIdx] = r;
      last = { boardIdx: item.boardIdx, cellIdx: item.cellIdx };
    }
    const nextTurn = prev.length % 2 === 0 ? "X" : "O";
    const nextActive = last ? (nr[last.cellIdx] ? null : last.cellIdx) : null;

    gameState.boards = nb;
    gameState.subResults = nr;
    gameState.history = prev;
    gameState.currentTurn = nextTurn;
    gameState.activeBoard = nextActive;
    gameState.lastMove = last;

    saveRoom(room);
    io.to(room.code).emit("game_update", gameState);
  });

  socket.on("request_random_dare", (callback) => {
    const room = findRoomByPlayerId(socket.id);
    if (!room) return;
    const randomDare = getRandomDare(room.gameState.tier);
    if (typeof callback === "function") {
      callback({ dare: randomDare });
    }
  });

  socket.on("send_dare", ({ dare }: { dare: string }) => {
    const room = findRoomByPlayerId(socket.id);
    if (!room) return;
    const { gameState } = room;
    const player = room.players.find(p => p.id === socket.id);
    if (!player || player.symbol === gameState.dareFor) return;

    gameState.currentDare = dare;
    gameState.dareSent = true;
    saveRoom(room);
    io.to(room.code).emit("game_update", gameState);
  });

  socket.on("dare_status_update", ({ status }: { status: DareStatus }) => {
    const room = findRoomByPlayerId(socket.id);
    if (!room) return;

    const { gameState } = room;
    gameState.dareStatus = status;

    if (status === "chickened" && gameState.dareFor) {
      gameState.scores[`${gameState.dareFor}chicken` as keyof typeof gameState.scores] += 1;
    }

    saveRoom(room);
    io.to(room.code).emit("game_update", gameState);
  });

  socket.on("send_reaction", ({ emoji }: { emoji: string }) => {
    const room = findRoomByPlayerId(socket.id);
    if (!room) return;
    io.to(room.code).emit("new_reaction", { emoji, id: Date.now() + Math.random() });
  });

  socket.on("send_message", ({ text }: { text: string }) => {
    const room = findRoomByPlayerId(socket.id);
    if (!room) return;

    const player = room.players.find(p => p.id === socket.id);
    if (!player) return;

    const message: ChatMessage = {
      sender: player.symbol,
      text,
      timestamp: Date.now()
    };
    room.messages.push(message);
    saveRoom(room);
    io.to(room.code).emit("new_message", message);
  });

  socket.on("request_rematch", () => {
    const room = findRoomByPlayerId(socket.id);
    if (!room) return;

    room.rematchRequested.add(socket.id);

    if (room.rematchRequested.size === room.players.length) {
      room.gameState = createInitialGameState(room.gameState.tier, room.gameState.scores);
      room.rematchRequested.clear();
      saveRoom(room);
      io.to(room.code).emit("rematch_ready", { boards: room.gameState.boards });
      io.to(room.code).emit("game_update", room.gameState);
    } else {
        saveRoom(room);
        // Optionally notify other player that a rematch was requested
        socket.to(room.code).emit("new_message", {
            sender: room.players.find(p => p.id === socket.id)?.symbol,
            text: "Requested a rematch!",
            timestamp: Date.now()
        });
    }
  });

  socket.on("disconnect", () => {
    const room = findRoomByPlayerId(socket.id);
    if (room) {
      const player = room.players.find(p => p.id === socket.id);
      socket.to(room.code).emit("new_message", {
        sender: player?.symbol,
        text: "Your opponent left the game 👋",
        timestamp: Date.now()
      });
    }
    console.log("User disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 3001;
initRooms().then(() => {
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});
