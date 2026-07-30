import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
const Sidebar = dynamic(() => import("../components/Sidebar"), { ssr: false });
import { apiFetch, getUser } from "../lib/api";

export default function Branches() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [branches, setBranches] = useState([]);
  const [form, setForm] = useState({ name: "", address: "" });
  const [error, setError] = useState("");

  async function load() {
    try {
      setBranches(await apiFetch("/api/branches"));
    } catch (e) {
      setError(e.message);
    }
  }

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
    load();
  }, []);

  const [planLimitError, setPlanLimitError] = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    setPlanLimitError(false);
    try {
      await apiFetch("/api/branches", { method: "POST", body: JSON.stringify(form) });
      setForm({ name: "", address: "" });
      load();
    } catch (e) {
      // Detect plan limit errors
      if (e.message && e.message.includes("FREE")) {
        setPlanLimitError(true);
      }
      setError(e.message);
    }
  }

  return (
    <div className="flex min-h-screen bg-noche">
      <Sidebar />
      <main className="flex-1 p-8">
        <h1 className="font-display text-3xl text-hueso mb-1">Sucursales</h1>
        <p className="text-hueso/50 text-sm mb-8">Administra los puntos de venta de tu negocio</p>

        {planLimitError && (
          <div className="bg-oro/10 border border-oro/30 rounded-xl p-4 mb-6 flex items-start gap-3">
            <span className="text-oro text-lg">⚠</span>
            <div>
              <p className="text-oro font-medium text-sm">Límite del plan FREE alcanzado</p>
              <p className="text-hueso/60 text-xs mt-1">
                Tu plan FREE permite máximo 2 sucursales. Actualiza a PRO para crear sucursales ilimitadas.
              </p>
            </div>
          </div>
        )}
        {error && !planLimitError && <p className="text-alerta mb-4">{error}</p>}

        <form onSubmit={handleCreate} className="bg-telar border border-oro/20 rounded-xl p-6 mb-8 flex gap-4 items-end flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs text-hueso/60 uppercase tracking-wide">Nombre</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full mt-1 bg-noche border border-oro/20 rounded-md px-3 py-2 text-hueso"
              required
            />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs text-hueso/60 uppercase tracking-wide">Dirección</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full mt-1 bg-noche border border-oro/20 rounded-md px-3 py-2 text-hueso"
            />
          </div>
          <button type="submit" className="bg-oro text-noche font-medium px-4 py-2 rounded-md hover:bg-oro/90">
            + Agregar sucursal
          </button>
        </form>

        {error && <p className="text-alerta mb-4">{error}</p>}

        <div className="bg-telar border border-oro/20 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-hueso/50 text-left border-b border-oro/10 bg-noche/40">
                <th className="p-4">Nombre</th>
                <th className="p-4">Dirección</th>
              </tr>
            </thead>
            <tbody>
              {branches.map((b) => (
                <tr key={b.id} className="border-b border-white/5">
                  <td className="p-4 text-hueso">{b.name}</td>
                  <td className="p-4 text-hueso/60">{b.address || "—"}</td>
                </tr>
              ))}
              {branches.length === 0 && (
                <tr><td colSpan={2} className="p-6 text-center text-hueso/40">No hay sucursales registradas.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
