import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Sidebar from "../components/Sidebar";
import { apiFetch, getUser } from "../lib/api";

export default function Sales() {
  const router = useRouter();
  const user = getUser();
  const [products, setProducts] = useState([]);
  const [branches, setBranches] = useState([]);
  const [sales, setSales] = useState([]);
  const [branchId, setBranchId] = useState("");
  const [cart, setCart] = useState([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadAll() {
    try {
      const [p, b, s] = await Promise.all([
        apiFetch("/api/products"),
        apiFetch("/api/branches"),
        apiFetch("/api/sales"),
      ]);
      setProducts(p);
      setBranches(b);
      setSales(s);
      if (user?.branchId) setBranchId(String(user.branchId));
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
    loadAll();
  }, []);

  function addToCart(productId) {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === productId);
      if (existing) {
        return prev.map((c) => (c.productId === productId ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { productId, name: product.name, price: Number(product.price), quantity: 1 }];
    });
  }

  function updateQty(productId, quantity) {
    setCart((prev) => prev.map((c) => (c.productId === productId ? { ...c, quantity: Number(quantity) } : c)));
  }

  function removeFromCart(productId) {
    setCart((prev) => prev.filter((c) => c.productId !== productId));
  }

  const total = cart.reduce((sum, c) => sum + c.price * c.quantity, 0);

  async function handleCheckout() {
    setError("");
    setSuccess("");
    if (!branchId || cart.length === 0) {
      setError("Selecciona una sucursal y añade al menos un producto");
      return;
    }
    try {
      await apiFetch("/api/sales", {
        method: "POST",
        body: JSON.stringify({
          branchId: Number(branchId),
          items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
        }),
      });
      setSuccess("Venta registrada correctamente");
      setCart([]);
      loadAll();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="flex min-h-screen bg-noche">
      <Sidebar />
      <main className="flex-1 p-8">
        <h1 className="font-display text-3xl text-hueso mb-1">Ventas</h1>
        <p className="text-hueso/50 text-sm mb-8">Registra una venta y consulta el historial</p>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-telar border border-oro/20 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg text-hueso">Productos disponibles</h2>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="bg-noche border border-oro/20 rounded-md px-3 py-1.5 text-sm text-hueso"
              >
                <option value="">Sucursal...</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {products.map((p) => (
                <button
                  key={p.id}
                  onClick={() => addToCart(p.id)}
                  className="bg-noche border border-oro/10 rounded-md p-3 text-left hover:border-oro/40 transition-colors"
                >
                  <p className="text-hueso text-sm">{p.name}</p>
                  <p className="text-oro text-xs mt-1">S/ {Number(p.price).toFixed(2)}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-telar border border-oro/20 rounded-xl p-6 flex flex-col">
            <h2 className="font-display text-lg text-hueso mb-4">Carrito</h2>
            <div className="flex-1 space-y-3">
              {cart.length === 0 && <p className="text-hueso/40 text-sm">Añade productos desde la izquierda</p>}
              {cart.map((c) => (
                <div key={c.productId} className="flex items-center justify-between text-sm">
                  <span className="text-hueso/80 flex-1 truncate">{c.name}</span>
                  <input
                    type="number"
                    min="1"
                    value={c.quantity}
                    onChange={(e) => updateQty(c.productId, e.target.value)}
                    className="w-14 bg-noche border border-oro/20 rounded-md px-2 py-1 text-hueso text-center mx-2"
                  />
                  <button onClick={() => removeFromCart(c.productId)} className="text-alerta text-xs">✕</button>
                </div>
              ))}
            </div>
            <div className="border-t border-oro/10 mt-4 pt-4">
              <div className="flex justify-between text-hueso mb-3">
                <span>Total</span>
                <span className="text-oro font-display text-xl">S/ {total.toFixed(2)}</span>
              </div>
              {error && <p className="text-alerta text-xs mb-2">{error}</p>}
              {success && <p className="text-chakana text-xs mb-2">{success}</p>}
              <button
                onClick={handleCheckout}
                className="w-full bg-oro text-noche font-medium py-2.5 rounded-md hover:bg-oro/90 transition-colors"
              >
                Registrar venta
              </button>
            </div>
          </div>
        </div>

        <div className="bg-telar border border-oro/20 rounded-xl p-6 mt-6">
          <h2 className="font-display text-lg text-hueso mb-4">Historial de ventas</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-hueso/50 text-left border-b border-oro/10">
                <th className="pb-2">#</th>
                <th className="pb-2">Sucursal</th>
                <th className="pb-2">Vendedor</th>
                <th className="pb-2">Total</th>
                <th className="pb-2">Fecha</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id} className="border-b border-white/5">
                  <td className="py-2 text-hueso/60">{s.id}</td>
                  <td className="py-2 text-hueso">{s.branch?.name}</td>
                  <td className="py-2 text-hueso/70">{s.user?.name}</td>
                  <td className="py-2 text-oro">S/ {Number(s.total).toFixed(2)}</td>
                  <td className="py-2 text-hueso/40">{new Date(s.createdAt).toLocaleString("es-PE")}</td>
                </tr>
              ))}
              {sales.length === 0 && (
                <tr><td colSpan={5} className="py-6 text-center text-hueso/40">Aún no hay ventas.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
