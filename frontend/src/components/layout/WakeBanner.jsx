import { useEffect, useState } from "react";
import { checkHealth } from "../../services/api";

export default function WakeBanner() {
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    let active = true;
    let retryTimer;
    const slowTimer = setTimeout(() => {
      if (active) setWaking(true);
    }, 1200);

    async function ping() {
      try {
        const data = await checkHealth();
        if (active && (data?.status === "ok" || data?.ok)) {
          clearTimeout(slowTimer);
          setWaking(false);
          return;
        }
      } catch {
        if (active) setWaking(true);
      }
      if (active) {
        retryTimer = setTimeout(ping, 5000);
      }
    }

    ping();
    return () => {
      active = false;
      clearTimeout(slowTimer);
      clearTimeout(retryTimer);
    };
  }, []);

  if (!waking) return null;

  return (
    <div
      role="status"
      style={{
        background: "#fef3c7",
        color: "#92400e",
        padding: "8px 16px",
        textAlign: "center",
        fontSize: "14px",
        fontWeight: 500,
        borderBottom: "1px solid #fcd34d",
      }}
    >
      Waking up the server, about 1 minute
    </div>
  );
}
