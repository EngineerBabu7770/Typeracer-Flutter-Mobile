const express = require("express");
const SocketServer = require("socket.io");
const mongoose = require("mongoose");
const http = require("http");

require("dotenv").config();

const app = express();
const httpServer = http.createServer(app);
const PORT = 3000;

mongoose
  .connect(process.env.MONGO_DB_URI)
  .then(() => {
    console.log(`CONNECTED TO MONGO DB SUCCESS!`);
  })
  .catch(() => {
    console.log(`FAILED TO CONNCTED TO DB!`);
  });

const io = new SocketServer(httpServer);

app.use(express.json());

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`SERVER STARTED!`);
});
