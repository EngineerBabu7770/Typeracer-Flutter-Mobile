const express = require("express");
const SocketServer = require("socket.io");
const mongoose = require("mongoose");
const http = require("http");
const Game = require("./models/room");
const getSentence = require("./api/getSentence");

require("dotenv").config();

const app = express();
const httpServer = http.createServer(app);
const PORT = 3000;

const io = new SocketServer.Server(httpServer);

app.use(express.json());

mongoose
  .connect(process.env.MONGO_DB_URI)
  .then(() => {
    console.log(`CONNECTED TO MONGO DB SUCCESS!`);
  })
  .catch(() => {
    console.log(`FAILED TO CONNCTED TO DB!`);
  });

io.on("connection", (socket) => {
  console.log("Conncted to socket with socketId --> ", socket.id);

  socket.on("createGame", async ({ nickname }) => {
    try {
      let game = new Game();
      const sentence = await getSentence();
      console.log({ sentence });
      game.words = sentence;

      let player = {
        socketID: socket.id,
        nickname: nickname,
        isPartyLeader: true,
      };

      game.players.push(player);

      const gameSaved = await game.save();
      console.log({ gameSavedId: gameSaved._id.toString() });
      socket.join(gameSaved._id.toString());
      io.to(gameSaved._id.toString()).emit("updateGame", game);
    } catch (error) {
      console.log(error);
    }
  });

  socket.on("joinGame", async ({ nickname, gameId }) => {
    try {
      // CHECK VALID GAME ID!
      if (!gameId.match(/^[0-9a-fA-F]{24}$/)) {
        socket.emit("errorOccurred", "Please enter a valid game ID.");
        return;
      }

      let game = await Game.findById(gameId);
      if (!game._id) {
        socket.emit("errorOccurred", "Unable to find the game.");
        return;
      }

      if (!game.isJoin) {
        socket.emit("errorOccurred", "Game is in progress, try later.");
        return;
      }

      let player = {
        socketID: socket.id,
        nickname: nickname,
        isPartyLeader: false,
      };

      game.players.push(player);
      game.isJoin = false;

      const gameUpdated = await game.save();

      socket.join(gameUpdated._id.toString());
      io.to(gameUpdated._id.toString()).emit("updateGame", gameUpdated);
    } catch (error) {
      console.log(error);
    }
  });
});

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`SERVER STARTED!`);
});
