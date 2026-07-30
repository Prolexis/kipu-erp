import { useState } from "react";
import { useRouter } from "next/router";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@alpha.pe");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al iniciar sesión");

      localStorage.setItem("kipu_token", data.token);
      localStorage.setItem("kipu_user", JSON.stringify(data.user));
      router.push("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-noche px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="font-display text-4xl text-oro">kipu</h1>
          <p className="text-hueso/60 text-sm mt-2">Inventario y ventas para tu negocio</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-telar border border-oro/20 rounded-xl p-8 space-y-4">
          <div>
            <label className="text-xs text-hueso/60 uppercase tracking-wide">Correo</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full mt-1 bg-noche border border-oro/20 rounded-md px-3 py-2 text-hueso focus:outline-none focus:border-oro"
              required
            />
          </div>
          <div>
            <label className="text-xs text-hueso/60 uppercase tracking-wide">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full mt-1 bg-noche border border-oro/20 rounded-md px-3 py-2 text-hueso focus:outline-none focus:border-oro"
              required
            />
          </div>

          {error && <p className="text-alerta text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-oro text-noche font-medium py-2.5 rounded-md hover:bg-oro/90 transition-colors disabled:opacity-50"
          >
            {loading ? "Ingresando..." : "Ingresar"}
          </button>

          <div className="text-xs text-hueso/40 pt-2 border-t border-oro/10 mt-4 space-y-1">
            <p className="text-hueso/60 font-medium mb-1">Cuentas de prueba:</p>
            <p>🏢 Empresa Alpha (FREE): admin@alpha.pe</p>
            <p>🏢 Empresa Beta (PRO): admin@beta.pe</p>
            <p className="text-hueso/30">Contraseña: admin123</p>
          </div>
        </form>

        <p className="text-center text-hueso/40 text-sm mt-4">
          ¿Empresa nueva?{" "}
          <a href="/register" className="text-oro hover:text-oro/80 transition-colors">
            Regístrate gratis
          </a>
        </p>
      </div>
    </div>
  );
}
