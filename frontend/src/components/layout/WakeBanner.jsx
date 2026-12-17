import { useEffect, useState } from "react";
import { subscribeSlowApi } from "../../services/api";

export default function WakeBanner() {
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    return subscribeSlowApi(setWaking);
  }, []);

  if (!waking) return null;

  return (
    <div role="status" className="wake-banner">
      Waking up server, please wait...
    </div>
  );
}
