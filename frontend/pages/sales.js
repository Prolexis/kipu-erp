import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
const Sidebar = dynamic(() => import("../components/Sidebar"), { ssr: false });
import { apiFetch, getUser } from "../lib/api";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export default function Sales() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [branches, setBranches] = useState([]);
  const [sales, setSales] = useState([]);
  const [branchId, setBranchId] = useState("");
  const [cart, setCart] = useState([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadAll(currentUser) {
    try {
      const [p, b, s] = await Promise.all([
        apiFetch("/api/products"),
        apiFetch("/api/branches"),
        apiFetch("/api/sales"),
      ]);
      setProducts(p);
      setBranches(b);
      setSales(s);
      const activeUser = currentUser || user;
      if (activeUser?.branchId) setBranchId(String(activeUser.branchId));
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
    loadAll(currentUser);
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
      loadAll(user);
    } catch (e) {
      setError(e.message);
    }
  }

  async function downloadXml(saleId, tipo) {
    const token = localStorage.getItem("kipu_token");
    try {
      const res = await fetch(`${API_URL}/api/comprobantes/${saleId}?tipo=${tipo}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { alert("Error al generar comprobante XML"); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `comprobante-${saleId}-${tipo}.xml`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("No se pudo conectar con el servidor");
    }
  }

  async function downloadPdf(saleId, tipo) {
    const token = localStorage.getItem("kipu_token");
    try {
      const res = await fetch(`${API_URL}/api/comprobantes/${saleId}/pdf?tipo=${tipo}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { alert("Error al generar PDF del comprobante"); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
    } catch {
      alert("No se pudo conectar con el servidor");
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
                disabled={user?.role !== "ADMIN"}
                className="bg-noche border border-oro/20 rounded-md px-3 py-1.5 text-sm text-hueso disabled:opacity-50"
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
                <th className="pb-2">Comprobante</th>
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
                  <td className="py-2">
                    <div className="flex gap-1 flex-wrap">
                      <button
                        id={`xml-boleta-${s.id}`}
                        onClick={() => downloadXml(s.id, "boleta")}
                        title="Descargar Boleta UBL 2.1 (XML)"
                        className="text-xs bg-oro/10 text-oro border border-oro/20 rounded px-2 py-1 hover:bg-oro/20 transition-colors"
                      >
                        Boleta XML
                      </button>
                      <button
                        id={`pdf-boleta-${s.id}`}
                        onClick={() => downloadPdf(s.id, "boleta")}
                        title="Ver/Imprimir Boleta (PDF)"
                        className="text-xs bg-chakana/20 text-chakana border border-chakana/30 rounded px-2 py-1 hover:bg-chakana/30 transition-colors"
                      >
                        Boleta PDF 📄
                      </button>
                      <button
                        id={`xml-factura-${s.id}`}
                        onClick={() => downloadXml(s.id, "factura")}
                        title="Descargar Factura UBL 2.1 (XML)"
                        className="text-xs bg-white/5 text-hueso/60 border border-oro/10 rounded px-2 py-1 hover:bg-white/10 transition-colors"
                      >
                        Factura XML
                      </button>
                      <button
                        id={`pdf-factura-${s.id}`}
                        onClick={() => downloadPdf(s.id, "factura")}
                        title="Ver/Imprimir Factura (PDF)"
                        className="text-xs bg-oro/20 text-oro border border-oro/30 rounded px-2 py-1 hover:bg-oro/30 transition-colors"
                      >
                        Factura PDF 📄
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {sales.length === 0 && (
                <tr><td colSpan={6} className="py-6 text-center text-hueso/40">Aún no hay ventas.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
