import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import Sidebar from "../components/Sidebar";
import { apiFetch } from "../lib/api";

export default function Dashboard() {
  const router = useRouter();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("kipu_token");
    if (!token) {
      router.replace("/login");
      return;
    }
    apiFetch("/api/dashboard/summary")
      .then(setSummary)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <div className="flex min-h-screen bg-noche">
      <Sidebar />
      <main className="flex-1 p-8">
        <h1 className="font-display text-3xl text-hueso mb-1">Dashboard</h1>
        <p className="text-hueso/50 text-sm mb-8">Resumen general de tu negocio</p>

        {error && <p className="text-alerta">{error}</p>}
        {!summary && !error && <p className="text-hueso/50">Cargando...</p>}

        {summary && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              <StatCard label="Ventas hoy" value={`S/ ${summary.totalToday.toFixed(2)}`} accent="oro" />
              <StatCard label="Transacciones hoy" value={summary.salesCountToday} accent="chakana" />
              <StatCard label="Alertas de stock" value={summary.lowStockAlerts.length} accent="alerta" />
              <StatCard label="Sucursales activas" value={summary.branchesCount} accent="oro" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-telar border border-oro/20 rounded-xl p-6">
                <h2 className="font-display text-lg text-hueso mb-4">Ventas últimos 7 días</h2>
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={summary.salesLast7Days}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                    <XAxis dataKey="date" stroke="#F1ECDF80" fontSize={12} tickFormatter={(d) => d.slice(5)} />
                    <YAxis stroke="#F1ECDF80" fontSize={12} />
                    <Tooltip
                      contentStyle={{ background: "#1B2340", border: "1px solid #C9A22740", color: "#F1ECDF" }}
                    />
                    <Line type="monotone" dataKey="total" stroke="#C9A227" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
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
              <h2 className="font-display text-lg text-alerta mb-4">Alertas de stock bajo</h2>
              {summary.lowStockAlerts.length === 0 ? (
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
                    {summary.lowStockAlerts.map((a, i) => (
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
    <div className="bg-telar border border-oro/20 rounded-xl p-5">
      <p className="text-hueso/50 text-xs uppercase tracking-wide mb-2">{label}</p>
      <p className={`font-display text-2xl ${colors[accent]}`}>{value}</p>
    </div>
  );
}
