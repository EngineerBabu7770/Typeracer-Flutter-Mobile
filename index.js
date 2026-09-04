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

  socket.on("timer", async ({ playerId, gameId }) => {
    try {
      console.log("1");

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
      console.log("1");

      let player = game.players.id(playerId);
      let countDown = 5;
      console.log(player);

      if (player.isPartyLeader) {
        let timerId = setInterval(async () => {
          if (countDown >= 0) {
            io.to(gameId).emit("timer", {
              countDown,
              msg: "Game Starting",
            });
            countDown--;
          } else {
            game.isJoin = false;
            game = await game.save();

            io.to(gameId).emit("updateGame", game);

            startGameClock(gameId);
            clearInterval(timerId);
          }
        }, 1000);
      }
    } catch (error) {
      console.log(error);
    }
  });

  socket.on("userInput", async ({ userInput, gameId }) => {
    try {
      console.log({ userInput, gameId });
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

      if (!game.isJoin && !game.isOver) {
        let player = game.players.find(
          (player) => player.socketID === socket.id,
        );
        console.log({
          player,
          players: game.players,
          currentSocketId: socket.id,
          condition: game.words[player.currentWordIndex] === userInput.trim(),
          userInp: userInput.trim(),
        });

        if (player && game.words[player.currentWordIndex] === userInput.trim()) {
          player.currentWordIndex++;
          if (player.currentWordIndex === game.words.length) {
            let endTime = new Date().getTime();
            let durationInMinutes = (endTime - game.startTime) / 60000;
            player.WPM = Math.round(game.words.length / durationInMinutes);
            const allFinished = game.players.every(
              (p) => p.currentWordIndex === game.words.length
            );
            if (allFinished) {
              game.isOver = true;
            }
          }
          game = await game.save();
          io.to(gameId).emit("updateGame", game);
        }
      }
    } catch (error) {
      console.log(error);
    }
  });
});

const startGameClock = async (gameId) => {
  let game = await Game.findById(gameId);

  game.startTime = new Date().getTime();
  game = await game.save();

  let time = 120;
  let timerId = setInterval(() => {
    if (time >= 0) {
      const timefortmat = calculateTime(time);
      console.log(gameId, timefortmat);

      console.log("ROOM:", gameId);
      console.log("ROOM EXISTS:", io.sockets.adapter.rooms.has(gameId));
      console.log("ROOM CLIENTS:", io.sockets.adapter.rooms.get(gameId)?.size);
      io.to(gameId).emit("timer", {
        countDown: timefortmat,
        msg: "Time remaining",
      });
      console.log(time);
      time--;
    }
  }, 1000);
};

const calculateTime = (time) => {
  let min = Math.floor(time / 60);
  let sec = time % 60;

  return `${min}:${sec < 10 ? "0" + sec : sec}`;
};

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`SERVER STARTED!`);
});
