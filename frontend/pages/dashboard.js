/**
 * Dashboard con actualizaciones en tiempo real vía Socket.io.
 *
 * Escucha dos eventos del servidor:
 *  - "venta:registrada"  → incrementa los contadores del día, agrega barra al gráfico
 *  - "stock:alerta"      → agrega las alertas al panel de stock bajo
 *
 * El estado del dashboard se inicializa con los datos del API REST
 * y se actualiza incrementalmente con los eventos de Socket.io,
 * sin necesidad de recargar la página.
 */

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
import { apiFetch } from "../lib/api";

// Sidebar y Recharts: solo cliente, evitan hydration mismatch
const Sidebar = dynamic(() => import("../components/Sidebar"), { ssr: false });
const RechartsLine = dynamic(
  () =>
    import("recharts").then((mod) => {
      const { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } = mod;
      return function Chart({ data }) {
        return (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
              <XAxis dataKey="date" stroke="#F1ECDF80" fontSize={12} tickFormatter={(d) => d.slice(5)} />
              <YAxis stroke="#F1ECDF80" fontSize={12} />
              <Tooltip
                contentStyle={{ background: "#1B2340", border: "1px solid #C9A22740", color: "#F1ECDF" }}
              />
              <Line type="monotone" dataKey="total" stroke="#C9A227" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        );
      };
    }),
  { ssr: false }
);

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export default function Dashboard() {
  const router = useRouter();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [liveAlerts, setLiveAlerts] = useState([]);
  const [liveToast, setLiveToast] = useState(null);

  // Cargar datos iniciales del dashboard
  const loadSummary = useCallback(async () => {
    try {
      const data = await apiFetch("/api/dashboard/summary");
      setSummary(data);
      setLiveAlerts(data.lowStockAlerts || []);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("kipu_token");
    if (!token) {
      router.replace("/login");
      return;
    }
    loadSummary();
  }, []);

  // Conectar Socket.io y suscribirse a eventos en tiempo real
  useEffect(() => {
    let socket = null;
    import("socket.io-client").then(({ io }) => {
      socket = io(API_URL, { transports: ["websocket", "polling"] });

      socket.on("connect", () => console.log("[Dashboard] Socket.io conectado"));

      // Evento: nueva venta registrada — actualizar contadores y gráfico
      socket.on("venta:registrada", ({ saleId, total }) => {
        console.log(`[Dashboard] Nueva venta #${saleId} — S/ ${total}`);

        // Mostrar toast de notificación
        setLiveToast(`✅ Venta #${saleId} registrada — S/ ${Number(total).toFixed(2)}`);
        setTimeout(() => setLiveToast(null), 4000);

        // Actualizar resumen de forma incremental (sin llamada API adicional)
        setSummary((prev) => {
          if (!prev) return prev;
          const today = new Date().toISOString().slice(0, 10);
          const updatedChart = prev.salesLast7Days.map((d) =>
            d.date === today ? { ...d, total: d.total + Number(total) } : d
          );
          return {
            ...prev,
            totalToday: prev.totalToday + Number(total),
            salesCountToday: prev.salesCountToday + 1,
            salesLast7Days: updatedChart,
          };
        });
      });

      // Evento: alerta de stock bajo — agregar al panel
      socket.on("stock:alerta", (alerts) => {
        console.log("[Dashboard] Alertas de stock:", alerts);
        setLiveAlerts((prev) => {
          // Fusionar con las existentes sin duplicar por producto+sucursal
          const existing = new Set(prev.map((a) => `${a.product}:${a.branch}`));
          const newAlerts = alerts.filter((a) => !existing.has(`${a.product}:${a.branch}`));
          return [...newAlerts, ...prev];
        });
      });

      socket.on("disconnect", () => console.log("[Dashboard] Socket.io desconectado"));
    });

    return () => {
      if (socket) socket.disconnect();
    };
  }, []);

  return (
    <div className="flex min-h-screen bg-noche">
      <Sidebar />
      <main className="flex-1 p-8">
        <div className="flex items-center justify-between mb-1">
          <h1 className="font-display text-3xl text-hueso">Dashboard</h1>
          {liveToast && (
            <div className="bg-verde/10 border border-verde/30 text-verde text-sm px-4 py-2 rounded-lg animate-pulse">
              {liveToast}
            </div>
          )}
        </div>
        <p className="text-hueso/50 text-sm mb-8">Resumen general de tu negocio</p>

        {error && <p className="text-alerta">{error}</p>}
        {!summary && !error && <p className="text-hueso/50">Cargando...</p>}

        {summary && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              <StatCard label="Ventas hoy" value={`S/ ${summary.totalToday.toFixed(2)}`} accent="oro" />
              <StatCard label="Transacciones hoy" value={summary.salesCountToday} accent="chakana" />
              <StatCard label="Alertas de stock" value={liveAlerts.length} accent="alerta" />
              <StatCard label="Sucursales activas" value={summary.branchesCount} accent="oro" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-telar border border-oro/20 rounded-xl p-6">
                <h2 className="font-display text-lg text-hueso mb-4">Ventas últimos 7 días</h2>
                <RechartsLine data={summary.salesLast7Days} />
              </div>

              <div className="bg-telar border border-oro/20 rounded-xl p-6">
                <h2 className="font-display text-lg text-hueso mb-4">Productos más vendidos</h2>
                <ul className="space-y-3">
                  {summary.topProducts.length === 0 && (
                    <p className="text-hueso/40 text-sm">Aún no hay ventas registradas.</p>
                  )}
                  {summary.topProducts.map((p, i) => (
                    <li key={p.name} className="flex items-center justify-between text-sm">
                      <span className="text-hueso/80">
                        <span className="text-oro mr-2">{i + 1}.</span>
                        {p.name}
                      </span>
                      <span className="text-hueso/50">{p.quantity} und.</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="bg-telar border border-alerta/30 rounded-xl p-6 mt-6">
              <h2 className="font-display text-lg text-alerta mb-4">
                Alertas de stock bajo
                {liveAlerts.length > 0 && (
                  <span className="ml-2 text-xs bg-alerta/20 text-alerta px-2 py-0.5 rounded-full">
                    {liveAlerts.length}
                  </span>
                )}
              </h2>
              {liveAlerts.length === 0 ? (
                <p className="text-hueso/40 text-sm">Todo el inventario está en niveles saludables.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-hueso/50 text-left border-b border-oro/10">
                      <th className="pb-2">Producto</th>
                      <th className="pb-2">Sucursal</th>
                      <th className="pb-2">Stock actual</th>
                      <th className="pb-2">Umbral</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liveAlerts.map((a, i) => (
                      <tr key={i} className="border-b border-white/5">
                        <td className="py-2 text-hueso">{a.product}</td>
                        <td className="py-2 text-hueso/60">{a.branch}</td>
                        <td className="py-2 text-alerta font-medium">{a.quantity}</td>
                        <td className="py-2 text-hueso/40">{a.threshold}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function StatCard({ label, value, accent }) {
  const colors = { oro: "text-oro", chakana: "text-chakana", alerta: "text-alerta" };
  return (
    <div className="bg-telar border border-oro/20 rounded-xl p-5 transition-all duration-300">
      <p className="text-hueso/50 text-xs uppercase tracking-wide mb-2">{label}</p>
      <p className={`font-display text-2xl ${colors[accent]}`}>{value}</p>
    </div>
  );
}
