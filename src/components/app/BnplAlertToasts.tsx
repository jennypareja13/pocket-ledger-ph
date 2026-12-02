import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  bnplAlertDismissalKey,
  bnplOverspendingAlerts,
  isBnplAlertDismissed,
  type BnplAlertType,
} from "@/lib/bnpl-alerts";
import { formatPHP } from "@/lib/money";

const ALERT_TYPES: readonly BnplAlertType[] = ["80-percent", "100-percent"];

export function BnplAlertToasts({
  enabled,
  spaceId,
  month,
  budget,
  due,
}: {
  enabled: boolean;
  spaceId: string;
  month: string;
  budget: number | undefined;
  due: number;
}) {
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(() => new Set());
  const [dismissalsLoaded, setDismissalsLoaded] = useState(false);
  const activeToastIds = useRef(new Set<string>());
  const alerts = useMemo(() => bnplOverspendingAlerts(budget, due), [budget, due]);

  useEffect(() => {
    setDismissalsLoaded(false);
    const keys = new Set<string>();
    if (spaceId) {
      try {
        const legacyKey = bnplAlertDismissalKey(spaceId, month);
        if (window.localStorage.getItem(legacyKey) === "1") keys.add(legacyKey);
        for (const type of ALERT_TYPES) {
          const key = bnplAlertDismissalKey(spaceId, month, type);
          if (window.localStorage.getItem(key) === "1") keys.add(key);
        }
      } catch {
        // Alerts remain dismissible for this page view if storage is unavailable.
      }
    }
    setDismissedKeys(keys);
    setDismissalsLoaded(true);
  }, [spaceId, month]);

  useEffect(() => {
    if (!dismissalsLoaded) return;
    if (!enabled || !spaceId) {
      for (const id of [...activeToastIds.current]) {
        activeToastIds.current.delete(id);
        toast.dismiss(id);
      }
      return;
    }
    const selectedType: BnplAlertType | null = alerts?.reaches100Percent
      ? "100-percent"
      : alerts?.reaches80Percent
        ? "80-percent"
        : null;
    const dismissed =
      selectedType !== null &&
      isBnplAlertDismissed(dismissedKeys, spaceId, month, selectedType);
    const selectedId = selectedType ? bnplAlertToastId(spaceId, month, selectedType) : null;

    for (const id of [...activeToastIds.current]) {
      if (id !== selectedId || dismissed) {
        activeToastIds.current.delete(id);
        toast.dismiss(id);
      }
    }
    if (!selectedType || dismissed || !alerts || !selectedId) return;

    const dismissalKey = bnplAlertDismissalKey(spaceId, month, selectedType);
    activeToastIds.current.add(selectedId);
    toast.warning(
      selectedType === "100-percent"
        ? "This month's unpaid BNPL installments reach or exceed your budget."
        : "This month's unpaid BNPL installments have reached 80% of your budget.",
      {
        id: selectedId,
        toasterId: "bnpl-alerts",
        position: "top-center",
        description: `${formatPHP(alerts.due)} of ${formatPHP(alerts.budget)} (${alerts.percent}%).`,
        duration: Infinity,
        closeButton: true,
        onDismiss: () => {
          if (!activeToastIds.current.delete(selectedId)) return;
          try {
            window.localStorage.setItem(dismissalKey, "1");
          } catch {
            // The alert still stays dismissed for this page view.
          }
          setDismissedKeys((current) => new Set(current).add(dismissalKey));
        },
      },
    );
  }, [alerts, dismissedKeys, dismissalsLoaded, enabled, month, spaceId]);

  useEffect(
    () => () => {
      for (const id of [...activeToastIds.current]) {
        activeToastIds.current.delete(id);
        toast.dismiss(id);
      }
    },
    [spaceId, month],
  );

  return null;
}

function bnplAlertToastId(spaceId: string, month: string, type: BnplAlertType): string {
  return `bnpl-alert:${encodeURIComponent(spaceId)}:${month}:${type}`;
}
