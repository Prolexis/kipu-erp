import { useEffect } from "react";
import { useRouter } from "next/router";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("kipu_token");
    router.replace(token ? "/dashboard" : "/login");
  }, []);

  return null;
}
