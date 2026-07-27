const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("kipu_token");
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    if (typeof window !== "undefined") {
      localStorage.removeItem("kipu_token");
      localStorage.removeItem("kipu_user");
      window.location.href = "/login";
    }
    throw new Error("Sesión expirada");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error?.toString() || "Error en la solicitud");
  }
  return data;
}

export function getUser() {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("kipu_user");
  return raw ? JSON.parse(raw) : null;
}

export function logout() {
  localStorage.removeItem("kipu_token");
  localStorage.removeItem("kipu_user");
  window.location.href = "/login";
}
