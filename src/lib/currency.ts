import { useEffect, useState } from "react";
import { onValue, ref as dbRef } from "firebase/database";
import { db } from "@/firebase";

const FALLBACK_USD_TO_IRR = 42000;

/**
 * Fetches live USD -> IRR exchange rate, with optional admin override
 * at Firebase RTDB `settings/usdToIrrRate`.
 */
export function useUsdToIrrRate() {
  const [apiRate, setApiRate] = useState<number>(FALLBACK_USD_TO_IRR);
  const [dbRate, setDbRate] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    fetch("https://open.er-api.com/v6/latest/USD")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const irr = Number(data?.rates?.IRR);
        if (Number.isFinite(irr) && irr > 0) {
          setApiRate(irr);
        }
      })
      .catch(() => {
        // Keep fallback rate if offline or API blocked
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const r = dbRef(db, "settings/usdToIrrRate");
    return onValue(
      r,
      (snap) => {
        const val = Number(snap.val());
        setDbRate(Number.isFinite(val) && val > 0 ? val : null);
      },
      () => {
        setDbRate(null);
      }
    );
  }, []);

  const rate = dbRate ?? apiRate;
  return { rate, loading };
}

export function convertUsdToIrr(usdAmount: number, rate: number) {
  const validUsd = Number.isFinite(usdAmount) && usdAmount > 0 ? usdAmount : 0;
  const irrValue = Math.round(validUsd * rate);
  return {
    irrValue,
    irrRaw: String(irrValue),
    irrFormatted: irrValue.toLocaleString("en-US"),
  };
}
