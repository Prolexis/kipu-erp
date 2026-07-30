import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { getUser, logout } from "../lib/api";

const links = [
  { href: "/dashboard", label: "Dashboard", icon: "◆" },
  { href: "/products", label: "Inventario", icon: "▤" },
  { href: "/sales", label: "Ventas", icon: "◈" },
];

const adminLinks = [
  { href: "/branches", label: "Sucursales", icon: "⌂" },
  { href: "/audit", label: "Auditoría", icon: "◎" },
];

export default function Sidebar() {
  const router = useRouter();
  const [user, setUser] = useState(null);

  useEffect(() => {
    setUser(getUser());
  }, []);

  const visibleLinks = user?.role === "ADMIN" ? [...links, ...adminLinks] : links;
  const isPro = user?.tenantPlan === "PRO";

  return (
    <aside className="w-64 bg-telar min-h-screen flex flex-col border-r border-oro/20">
      <div className="px-6 py-8 border-b border-oro/20">
        <h1 className="font-display text-2xl text-oro tracking-wide">kipu</h1>
        {/* Nombre de empresa + badge de plan */}
        {user?.tenantName && (
          <div className="mt-2 flex items-center gap-2">
            <p className="text-xs text-hueso/60 truncate">{user.tenantName}</p>
            <span
              className={`text-xs font-bold px-1.5 py-0.5 rounded flex-shrink-0 ${
                isPro
                  ? "bg-oro/20 text-oro"
                  : "bg-hueso/10 text-hueso/50"
              }`}
            >
              {user.tenantPlan}
            </span>
          </div>
        )}
      </div>
      <nav className="flex-1 px-3 py-6 space-y-1">
        {visibleLinks.map((link) => {
          const active = router.pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-md text-sm transition-colors ${
                active
                  ? "bg-oro/10 text-oro border-l-2 border-oro"
                  : "text-hueso/70 hover:bg-white/5 hover:text-hueso"
              }`}
            >
              <span>{link.icon}</span>
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="px-6 py-4 border-t border-oro/20">
        <p className="text-sm text-hueso">{user?.name}</p>
        <p className="text-xs text-hueso/50 mb-3">{user?.role === "ADMIN" ? "Administrador" : "Vendedor"}</p>
        {/* Upgrade prompt para plan FREE */}
        {user?.tenantPlan === "FREE" && user?.role === "ADMIN" && (
          <div className="bg-oro/5 border border-oro/20 rounded-lg px-3 py-2 mb-3">
            <p className="text-xs text-oro/80 font-medium">Plan FREE</p>
            <p className="text-xs text-hueso/40 mt-0.5">Hasta 2 sucursales</p>
          </div>
        )}
        <button
          onClick={logout}
          className="text-xs text-alerta hover:text-alerta/80 transition-colors"
        >
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
