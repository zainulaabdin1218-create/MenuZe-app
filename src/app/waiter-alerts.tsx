import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

const e = React.createElement;
const SERIF = Platform.select({ ios: "Georgia", android: "serif", web: "Georgia, 'Times New Roman', serif" });

function playRingtone() {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1174, 880, 1174].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.18 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.18);
      osc.stop(ctx.currentTime + idx * 0.18 + 0.17);
    });
  } catch {}
}

export default function WaiterAlertsScreen() {
  const router = useRouter();
  const calls = useQuery(api.menu.getMyWaiterCalls);
  const resolveCall = useMutation(api.menu.resolveWaiterCall);
  const deleteCalls = useMutation(api.menu.deleteWaiterCalls);
  const [selected, setSelected] = useState<Id<"waiterCalls">[]>([]);
  const prevActiveRef = useRef<number | null>(null);

  const activeCount = calls ? calls.filter((c) => c.status === "active").length : 0;
  const selectMode = selected.length > 0;

  useEffect(() => {
    if (calls === undefined) return;
    if (prevActiveRef.current !== null && activeCount > prevActiveRef.current) playRingtone();
    prevActiveRef.current = activeCount;
  }, [activeCount, calls]);

  const toggleSelect = (id: Id<"waiterCalls">) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const onSelectAll = () => {
    if (!calls) return;
    setSelected(selected.length === calls.length ? [] : calls.map((c) => c._id));
  };

  const onDeleteSelected = async () => {
    if (selected.length === 0) return;
    await deleteCalls({ callIds: selected });
    setSelected([]);
  };

  if (calls === undefined) return e(SafeAreaView, { style: s.safe }, e(ActivityIndicator, { size: "large", color: "#EF4444", style: { marginTop: 80 } }));

  return e(SafeAreaView, { style: s.safe },
    e(ScrollView, { contentContainerStyle: s.scroll },
      selectMode
        ? e(View, { style: s.row },
            e(TouchableOpacity, { onPress: () => setSelected([]), style: s.pill }, e(Text, { style: s.w }, `Cancel (${selected.length})`)),
            e(View, { style: { flexDirection: "row", gap: 8 } },
              e(TouchableOpacity, { onPress: onSelectAll, style: s.pillW }, e(Text, { style: s.d }, selected.length === calls.length ? "Deselect All" : "Select All")),
              e(TouchableOpacity, { onPress: onDeleteSelected, style: s.pillRed }, e(Ionicons, { name: "trash", size: 14, color: "#FFF" }), e(Text, { style: s.w }, "Delete"))
            )
          )
        : e(View, { style: s.row },
            e(TouchableOpacity, { onPress: () => router.replace("/dashboard"), style: s.pill }, e(Text, { style: s.w }, "← Dashboard")),
            e(View, { style: { flexDirection: "row", gap: 8, alignItems: "center" } },
              e(TouchableOpacity, { onPress: playRingtone, style: s.pill }, e(Ionicons, { name: "volume-high", size: 15, color: "#F59E0B" }), e(Text, { style: s.a }, "Test Sound")),
              e(Text, { style: s.redTxt }, `${activeCount} Active`)
            )
          ),
      e(Text, { style: s.h1 }, "Waiter Alerts"),
      calls.length > 0 ? e(Text, { style: s.hint }, "Tip: Press & hold any alert to select or delete.") : null,
      calls.length === 0
        ? e(View, { style: s.box }, e(Text, { style: s.m }, "No waiter requests yet."))
        : calls.map((c) => {
            const isSel = selected.includes(c._id);
            return e(TouchableOpacity, {
              key: c._id,
              activeOpacity: 0.85,
              onLongPress: () => toggleSelect(c._id),
              onPress: () => { if (selectMode) toggleSelect(c._id); },
              style: [s.card, c.status === "resolved" && !isSel && { opacity: 0.55 }, isSel && s.cardSel] as any,
            },
              e(View, { style: s.row },
                e(View, { style: { flexDirection: "row", alignItems: "center", gap: 8 } },
                  selectMode ? e(Ionicons, { name: isSel ? "checkbox" : "square-outline", size: 18, color: isSel ? "#F59E0B" : "#71717A" }) : null,
                  e(View, { style: s.badge }, e(Text, { style: s.d }, c.tableNumber))
                ),
                e(Text, { style: s.m }, new Date(c.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }))
              ),
              e(Text, { style: s.req }, c.requestType || "Assistance Needed"),
              e(Text, { style: s.guest }, `Name: ${c.customerName || "Guest"}  •  Table: ${c.tableNumber}`),
              c.status === "active"
                ? e(TouchableOpacity, { onPress: () => resolveCall({ callId: c._id }), style: s.doneBtn }, e(Ionicons, { name: "checkmark-circle", size: 16, color: "#0D0D0F" }), e(Text, { style: s.d }, "Mark Attended"))
                : e(Text, { style: s.ok }, "✓ Attended")
            );
          })
    )
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0D0D0F" }, scroll: { padding: 20, maxWidth: 520, width: "100%", alignSelf: "center", paddingBottom: 48 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  h1: { fontFamily: SERIF, color: "#FFF", fontSize: 28, fontWeight: "700", marginBottom: 4 },
  hint: { color: "#71717A", fontSize: 12, marginBottom: 14 },
  w: { color: "#FFF", fontSize: 13, fontWeight: "600" }, d: { color: "#0D0D0F", fontSize: 12, fontWeight: "700" }, a: { color: "#F59E0B", fontSize: 12, fontWeight: "700" }, redTxt: { color: "#EF4444", fontSize: 13, fontWeight: "700" }, m: { color: "#A1A1AA", fontSize: 12 },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#18181B", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: "#27272A" },
  pillW: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#FFF", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  pillRed: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#EF4444", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  box: { backgroundColor: "#18181B", borderRadius: 16, padding: 24, alignItems: "center", borderWidth: 1, borderColor: "#27272A" },
  card: { backgroundColor: "#18181B", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#27272A", marginBottom: 12 },
  cardSel: { borderColor: "#F59E0B", backgroundColor: "#1F1D18" },
  badge: { backgroundColor: "#F59E0B", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  req: { color: "#FFF", fontSize: 18, fontWeight: "700", marginBottom: 6 },
  guest: { color: "#E4E4E7", fontSize: 13, fontWeight: "600" },
  doneBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: "#FFF", height: 42, borderRadius: 999, marginTop: 14 },
  ok: { color: "#22C55E", fontSize: 12, fontWeight: "700", marginTop: 10 },
});
