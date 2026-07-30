/**
 * Servidor Express principal — Kipu ERP
 */

const http = require("http");
const app = require("./app");
const socketLib = require("./lib/socket");

const server = http.createServer(app);

// ── Socket.io ─────────────────────────────────────────────────────────────────
const io = socketLib.init(server);
io.on("connection", (socket) => {
  socket.on("worker:venta_procesada", (data) => {
    console.log(`[Socket.io] Rebroadcasting venta_procesada — Venta #${data.saleId}`);
    io.emit("venta:registrada", { saleId: data.saleId, total: data.total });
    if (data.lowStockAlerts?.length > 0) {
      io.emit("stock:alerta", data.lowStockAlerts);
    }
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`kipu-erp backend en puerto ${PORT}`);
  console.log(`📚 API Docs: http://localhost:${PORT}/api/docs`);
});
