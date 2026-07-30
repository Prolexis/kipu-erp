/**
 * Singleton de Socket.io.
 * El servidor Express lo inicializa con `init(httpServer)`.
 * El Worker lo importa para emitir eventos a los clientes conectados.
 *
 * NOTA: En producción multi-proceso se usaría socket.io-redis adapter.
 * Para este proyecto mono-nodo, el singleton en memoria es suficiente.
 */
let _io = null;

function init(httpServer) {
  const { Server } = require("socket.io");
  _io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  _io.on("connection", (socket) => {
    console.log(`[Socket.io] Cliente conectado: ${socket.id}`);
    socket.on("disconnect", () =>
      console.log(`[Socket.io] Cliente desconectado: ${socket.id}`)
    );
  });

  return _io;
}

function getIo() {
  return _io;
}

module.exports = { init, getIo };
