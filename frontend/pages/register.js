/**
 * Página de registro de nueva empresa (tenant onboarding).
 * Crea el tenant + primer usuario ADMIN en un solo step.
 */

import { useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import Head from "next/head";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export default function Register() {
  const router = useRouter();
  const [form, setForm] = useState({
    companyName: "",
    adminName: "",
    adminEmail: "",
    adminPassword: "",
    plan: "FREE",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/auth/register-tenant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Error al registrar la empresa");
        return;
      }

      setSuccess(data.message);
      setTimeout(() => router.push("/login"), 2500);
    } catch (err) {
      setError("No se pudo conectar con el servidor");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>Registrar empresa — Kipu ERP</title>
        <meta name="description" content="Crea tu cuenta de empresa en Kipu ERP" />
      </Head>

      <div className="min-h-screen bg-noche flex items-center justify-center p-4">
        {/* Fondo decorativo */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-oro/5 rounded-full blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-chakana/5 rounded-full blur-3xl" />
        </div>

        <div className="relative w-full max-w-lg">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-oro/10 border border-oro/30 rounded-2xl mb-4">
              <span className="text-2xl">🏢</span>
            </div>
            <h1 className="font-display text-3xl text-hueso mb-2">Registra tu empresa</h1>
            <p className="text-hueso/50 text-sm">
              Comienza gratis. Sin tarjeta de crédito requerida.
            </p>
          </div>

          {/* Card */}
          <div className="bg-telar border border-oro/20 rounded-2xl p-8 shadow-2xl">
            {success ? (
              <div className="text-center py-6">
                <div className="text-4xl mb-4">🎉</div>
                <p className="text-verde font-medium text-lg mb-2">{success}</p>
                <p className="text-hueso/50 text-sm">Redirigiendo al login...</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <div className="bg-alerta/10 border border-alerta/30 text-alerta text-sm px-4 py-3 rounded-lg">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-hueso/70 text-xs uppercase tracking-wider mb-2">
                    Nombre de la empresa
                  </label>
                  <input
                    id="companyName"
                    name="companyName"
                    type="text"
                    required
                    placeholder="Ej: Distribuidora Peruana SAC"
                    value={form.companyName}
                    onChange={handleChange}
                    className="w-full bg-noche border border-oro/20 rounded-lg px-4 py-3 text-hueso placeholder-hueso/30 focus:outline-none focus:border-oro/60 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-hueso/70 text-xs uppercase tracking-wider mb-2">
                    Tu nombre (administrador)
                  </label>
                  <input
                    id="adminName"
                    name="adminName"
                    type="text"
                    required
                    placeholder="Nombre completo"
                    value={form.adminName}
                    onChange={handleChange}
                    className="w-full bg-noche border border-oro/20 rounded-lg px-4 py-3 text-hueso placeholder-hueso/30 focus:outline-none focus:border-oro/60 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-hueso/70 text-xs uppercase tracking-wider mb-2">
                    Correo electrónico
                  </label>
                  <input
                    id="adminEmail"
                    name="adminEmail"
                    type="email"
                    required
                    placeholder="admin@tuempresa.com"
                    value={form.adminEmail}
                    onChange={handleChange}
                    className="w-full bg-noche border border-oro/20 rounded-lg px-4 py-3 text-hueso placeholder-hueso/30 focus:outline-none focus:border-oro/60 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-hueso/70 text-xs uppercase tracking-wider mb-2">
                    Contraseña
                  </label>
                  <input
                    id="adminPassword"
                    name="adminPassword"
                    type="password"
                    required
                    minLength={6}
                    placeholder="Mínimo 6 caracteres"
                    value={form.adminPassword}
                    onChange={handleChange}
                    className="w-full bg-noche border border-oro/20 rounded-lg px-4 py-3 text-hueso placeholder-hueso/30 focus:outline-none focus:border-oro/60 transition-colors"
                  />
                </div>

                {/* Plan selection */}
                <div>
                  <label className="block text-hueso/70 text-xs uppercase tracking-wider mb-3">
                    Plan
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {["FREE", "PRO"].map((p) => (
                      <label
                        key={p}
                        className={`relative flex flex-col p-4 rounded-xl border-2 cursor-pointer transition-all ${
                          form.plan === p
                            ? "border-oro bg-oro/10"
                            : "border-oro/20 bg-noche/50 hover:border-oro/40"
                        }`}
                      >
                        <input
                          type="radio"
                          name="plan"
                          value={p}
                          checked={form.plan === p}
                          onChange={handleChange}
                          className="sr-only"
                        />
                        <span className="font-display text-lg text-hueso mb-1">{p}</span>
                        <span className="text-hueso/50 text-xs">
                          {p === "FREE" ? "Gratis — hasta 2 sucursales" : "Pro — sucursales ilimitadas"}
                        </span>
                        {p === "PRO" && (
                          <span className="absolute top-2 right-2 bg-oro text-noche text-xs font-bold px-1.5 py-0.5 rounded">
                            Popular
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                </div>

                <button
                  id="submit-register"
                  type="submit"
                  disabled={loading}
                  className="w-full bg-oro text-noche font-semibold py-3 rounded-xl hover:bg-oro/90 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                >
                  {loading ? "Creando empresa..." : "Crear empresa gratis"}
                </button>
              </form>
            )}
          </div>

          <p className="text-center text-hueso/40 text-sm mt-6">
            ¿Ya tienes cuenta?{" "}
            <Link href="/login" className="text-oro hover:text-oro/80 transition-colors">
              Inicia sesión
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
