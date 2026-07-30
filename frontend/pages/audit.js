import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
const Sidebar = dynamic(() => import("../components/Sidebar"), { ssr: false });
import { apiFetch, getUser } from "../lib/api";

export default function Audit() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("kipu_token");
    if (!token) {
      router.replace("/login");
      return;
    }
    const currentUser = getUser();
    setUser(currentUser);
    if (currentUser?.role !== "ADMIN") {
      router.replace("/dashboard");
      return;
    }
    apiFetch("/api/audit-log").then(setLogs).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="flex min-h-screen bg-noche">
      <Sidebar />
      <main className="flex-1 p-8">
        <h1 className="font-display text-3xl text-hueso mb-1">Auditoría</h1>
        <p className="text-hueso/50 text-sm mb-8">Historial de acciones realizadas en el sistema</p>

        {error && <p className="text-alerta mb-4">{error}</p>}

        <div className="bg-telar border border-oro/20 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-hueso/50 text-left border-b border-oro/10 bg-noche/40">
                <th className="p-4">Usuario</th>
                <th className="p-4">Acción</th>
                <th className="p-4">Detalle</th>
                <th className="p-4">Fecha</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b border-white/5">
                  <td className="p-4 text-hueso">{log.user?.name}</td>
                  <td className="p-4 text-oro text-xs uppercase tracking-wide">{log.action}</td>
                  <td className="p-4 text-hueso/70">{log.details}</td>
                  <td className="p-4 text-hueso/40">{new Date(log.createdAt).toLocaleString("es-PE")}</td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr><td colSpan={4} className="p-6 text-center text-hueso/40">Aún no hay actividad registrada.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
