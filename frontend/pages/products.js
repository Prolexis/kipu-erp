import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
const Sidebar = dynamic(() => import("../components/Sidebar"), { ssr: false });
import { apiFetch, getUser } from "../lib/api";

export default function Products() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [branches, setBranches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", sku: "", price: "", categoryId: "", branchId: "", initialQuantity: "" });

  async function loadAll() {
    try {
      const [p, b, c] = await Promise.all([
        apiFetch("/api/products"),
        apiFetch("/api/branches"),
        apiFetch("/api/categories"),
      ]);
      setProducts(p);
      setBranches(b);
      setCategories(c);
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
    setUser(getUser());
    loadAll();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/api/products", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          sku: form.sku,
          price: Number(form.price),
          categoryId: form.categoryId ? Number(form.categoryId) : null,
          branchId: Number(form.branchId),
          initialQuantity: Number(form.initialQuantity) || 0,
        }),
      });
      setForm({ name: "", sku: "", price: "", categoryId: "", branchId: "", initialQuantity: "" });
      setShowForm(false);
      loadAll();
    } catch (e) {
      setError(e.message);
    }
  }

  async function handleDelete(id) {
    if (!confirm("¿Eliminar este producto?")) return;
    try {
      await apiFetch(`/api/products/${id}`, { method: "DELETE" });
      loadAll();
    } catch (e) {
      setError(e.message);
    }
  }

  const isAdmin = user?.role === "ADMIN";

  return (
    <div className="flex min-h-screen bg-noche">
      <Sidebar />
      <main className="flex-1 p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display text-3xl text-hueso mb-1">Inventario</h1>
            <p className="text-hueso/50 text-sm">Productos y stock por sucursal</p>
          </div>
          {isAdmin && (
            <button
              onClick={() => setShowForm(!showForm)}
              className="bg-oro text-noche font-medium px-4 py-2 rounded-md hover:bg-oro/90 transition-colors"
            >
              {showForm ? "Cancelar" : "+ Nuevo producto"}
            </button>
          )}
        </div>

        {error && <p className="text-alerta mb-4">{error}</p>}

        {showForm && (
          <form onSubmit={handleCreate} className="bg-telar border border-oro/20 rounded-xl p-6 mb-8 grid grid-cols-2 md:grid-cols-3 gap-4">
            <input
              placeholder="Nombre"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="bg-noche border border-oro/20 rounded-md px-3 py-2 text-hueso col-span-2 md:col-span-1"
              required
            />
            <input
              placeholder="SKU"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              className="bg-noche border border-oro/20 rounded-md px-3 py-2 text-hueso"
              required
            />
            <input
              placeholder="Precio (S/)"
              type="number"
              step="0.01"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="bg-noche border border-oro/20 rounded-md px-3 py-2 text-hueso"
              required
            />
            <select
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="bg-noche border border-oro/20 rounded-md px-3 py-2 text-hueso"
            >
              <option value="">Sin categoría</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={form.branchId}
              onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              className="bg-noche border border-oro/20 rounded-md px-3 py-2 text-hueso"
              required
            >
              <option value="">Sucursal...</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <input
              placeholder="Stock inicial"
              type="number"
              value={form.initialQuantity}
              onChange={(e) => setForm({ ...form, initialQuantity: e.target.value })}
              className="bg-noche border border-oro/20 rounded-md px-3 py-2 text-hueso"
            />
            <button type="submit" className="bg-chakana text-hueso font-medium px-4 py-2 rounded-md hover:bg-chakana/90 col-span-2 md:col-span-1">
              Guardar producto
            </button>
          </form>
        )}

        <div className="bg-telar border border-oro/20 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-hueso/50 text-left border-b border-oro/10 bg-noche/40">
                <th className="p-4">Producto</th>
                <th className="p-4">SKU</th>
                <th className="p-4">Categoría</th>
                <th className="p-4">Precio</th>
                <th className="p-4">Stock por sucursal</th>
                {isAdmin && <th className="p-4">Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b border-white/5">
                  <td className="p-4 text-hueso">{p.name}</td>
                  <td className="p-4 text-hueso/60">{p.sku}</td>
                  <td className="p-4 text-hueso/60">{p.category?.name || "—"}</td>
                  <td className="p-4 text-oro">S/ {Number(p.price).toFixed(2)}</td>
                  <td className="p-4 text-hueso/70">
                    {p.stocks.map((s) => (
                      <span key={s.id} className={`inline-block mr-3 ${s.quantity <= p.lowStockAt ? "text-alerta" : ""}`}>
                        {s.branch.name}: {s.quantity}
                      </span>
                    ))}
                  </td>
                  {isAdmin && (
                    <td className="p-4">
                      <button onClick={() => handleDelete(p.id)} className="text-alerta text-xs hover:underline">
                        Eliminar
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-hueso/40">No hay productos registrados.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
