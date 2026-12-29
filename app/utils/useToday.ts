import { useEffect, useState } from "react";

export function useToday() {
  const [today, setToday] = useState(
    () => new Date().toISOString().split("T")[0],
  );

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;

    const scheduleRefresh = () => {
      const now = new Date();
      const nextMidnight = new Date(now);
      nextMidnight.setUTCHours(24, 0, 0, 0);

      timeout = setTimeout(() => {
        setToday(new Date().toISOString().split("T")[0]);
        scheduleRefresh();
      }, nextMidnight.getTime() - now.getTime());
    };

    scheduleRefresh();
    return () => clearTimeout(timeout);
  }, []);

  return today;
}
