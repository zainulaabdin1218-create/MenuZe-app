import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

const e = React.createElement;
const SERIF = Platform.select({ ios: "Georgia", android: "serif", web: "Georgia, 'Times New Roman', serif" });

function playOrderRingtone() {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    [659, 880, 1046, 1318].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.16 + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.16);
      osc.stop(ctx.currentTime + idx * 0.16 + 0.16);
    });
  } catch {}
}

export default function OrdersScreen() {
  const router = useRouter();
  const restaurant = useQuery(api.menu.getMyRestaurant);
  const orders = useQuery(api.menu.getMyOrders);
  const updateStatus = useMutation(api.menu.updateOrderStatus);
  const deleteOrders = useMutation(api.menu.deleteOrders);
  const [selected, setSelected] = useState<Id<"orders">[]>([]);
  const prevActiveRef = useRef<number | null>(null);

  const activeCount = orders ? orders.filter((o) => o.status !== "completed").length : 0;

  useEffect(() => {
    if (orders === undefined) return;
    if (prevActiveRef.current !== null && activeCount > prevActiveRef.current) playOrderRingtone();
    prevActiveRef.current = activeCount;
  }, [activeCount, orders]);

  if (orders === undefined) return e(SafeAreaView, { style: s.safe }, e(ActivityIndicator, { size: "large", color: "#22C55E", style: { marginTop: 80 } }));

  const selectMode = selected.length > 0;
  const toggleSel = (id: Id<"orders">) => setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const onSelectAll = () => setSelected(selected.length === orders.length ? [] : orders.map((o) => o._id));
  const onDeleteSel = async () => { await deleteOrders({ orderIds: selected }); setSelected([]); };

  const onShareReceipts = async () => {
    const chosen = orders.filter((o) => selected.includes(o._id));
    if (chosen.length === 0) return;
    const brand = restaurant?.name || "MenuZe Restaurant";
    const text = chosen.map((o) => {
      const isTake = o.orderType === "takeaway";
      const doneTs = o.completedAt || o.createdAt;
      const d = new Date(doneTs);
      const dateStr = d.toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
      const timeStr = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const cred = isTake ? `Take Away • Mobile: ${o.phoneNumber || "N/A"}` : `Dine-In • ${o.tableNumber || "N/A"}`;
      const lines = o.items.map((it) => `  • ${it.qty}x ${it.name} — Rs. ${it.price}`).join("\n");
      return `🧾 *${brand} — Digital Receipt*\nCustomer: ${o.customerName || "Guest"}\nType: ${cred}\nStatus: ${o.status.toUpperCase()}\nDate: ${dateStr} | Time: ${timeStr}\nItems:\n${lines}\n*Total: Rs. ${o.totalAmount}*`;
    }).join("\n\n--------------------\n\n");

    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: `${brand} Order Receipt`, text });
      } else if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        window.alert("Digital receipt copied to clipboard! Ready to paste & share.");
      } else {
        await Share.share({ message: text });
      }
      setSelected([]);
    } catch {}
  };

  return e(SafeAreaView, { style: s.safe },
    e(ScrollView, { contentContainerStyle: s.scroll },
      selectMode
        ? e(View, { style: s.row },
            e(TouchableOpacity, { onPress: () => setSelected([]), style: s.pill }, e(Text, { style: s.w }, `Cancel (${selected.length})`)),
            e(View, { style: { flexDirection: "row", gap: 6, flexWrap: "wrap" } },
              e(TouchableOpacity, { onPress: onSelectAll, style: s.pillW }, e(Text, { style: s.d }, selected.length === orders.length ? "Deselect" : "Select All")),
              e(TouchableOpacity, { onPress: onShareReceipts, style: s.pillA }, e(Ionicons, { name: "share-social", size: 13, color: "#0D0D0F" }), e(Text, { style: s.d }, "Share")),
              e(TouchableOpacity, { onPress: onDeleteSel, style: s.pillRed }, e(Ionicons, { name: "trash", size: 13, color: "#FFF" }), e(Text, { style: s.w }, "Delete"))
            )
          )
        : e(View, { style: s.row },
            e(TouchableOpacity, { onPress: () => router.replace("/dashboard"), style: s.pill }, e(Text, { style: s.w }, "← Dashboard")),
            e(View, { style: { flexDirection: "row", gap: 8, alignItems: "center" } },
              e(TouchableOpacity, { onPress: playOrderRingtone, style: s.pill }, e(Ionicons, { name: "volume-high", size: 15, color: "#22C55E" }), e(Text, { style: s.g }, "Test Sound")),
              e(Text, { style: s.g }, `${activeCount} Active`)
            )
          ),
      e(Text, { style: s.h1 }, "Orders Placed"),
      orders.length > 0 ? e(Text, { style: s.hint }, "Tip: Press & hold any order to Share Digital Receipt or Delete.") : null,
      orders.length === 0
        ? e(View, { style: s.box }, e(Text, { style: s.m }, "No orders placed yet."))
        : orders.map((o) => {
            const isTakeaway = o.orderType === "takeaway";
            const isSel = selected.includes(o._id);
            const doneDate = o.completedAt ? new Date(o.completedAt) : null;
            return e(TouchableOpacity, {
              key: o._id,
              activeOpacity: 0.9,
              onLongPress: () => toggleSel(o._id),
              onPress: () => { if (selectMode) toggleSel(o._id); },
              style: [s.card, o.status === "completed" && !isSel && { opacity: 0.7 }, isSel && s.cardSel] as any,
            },
              e(View, { style: s.row },
                e(View, { style: { flexDirection: "row", gap: 6, alignItems: "center" } },
                  selectMode ? e(Ionicons, { name: isSel ? "checkbox" : "square-outline", size: 18, color: isSel ? "#F59E0B" : "#71717A" }) : null,
                  e(View, { style: [s.badge, isTakeaway ? s.bgBlue : s.bgAmber] as any }, e(Text, { style: s.d }, isTakeaway ? "Take Away" : "Dine-In")),
                  e(View, { style: s.statusPill }, e(Text, { style: s.statusTxt }, o.status.toUpperCase()))
                ),
                e(Text, { style: s.m }, new Date(o.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }))
              ),
              e(Text, { style: s.cust }, `Customer: ${o.customerName || "Guest"}`),
              e(Text, { style: s.cred }, isTakeaway ? `Mobile: ${o.phoneNumber || "N/A"}` : `Table: ${o.tableNumber || "N/A"}`),
              e(View, { style: s.itemsBox }, o.items.map((it, idx) => e(Text, { key: idx, style: s.itemTxt }, `${it.qty}x ${it.name} — Rs. ${it.price}`))),
              e(Text, { style: s.total }, `Total: Rs. ${o.totalAmount}`),
              o.status !== "completed"
                ? e(View, { style: { flexDirection: "row", gap: 8, marginTop: 12 } },
                    o.status === "pending" ? e(TouchableOpacity, { onPress: () => updateStatus({ orderId: o._id, status: "cooking" }), style: s.cookBtn }, e(Ionicons, { name: "flame", size: 15, color: "#0D0D0F" }), e(Text, { style: s.d }, "Start Cooking")) : null,
                    e(TouchableOpacity, { onPress: () => updateStatus({ orderId: o._id, status: "completed" }), style: s.doneBtn }, e(Ionicons, { name: "checkmark-done", size: 16, color: "#0D0D0F" }), e(Text, { style: s.d }, "Complete Order"))
                  )
                : e(Text, { style: [s.g, { marginTop: 10 }] as any }, `✓ Completed${doneDate ? ` • ${doneDate.toLocaleDateString()} at ${doneDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}`)
            );
          })
    )
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0D0D0F" }, scroll: { padding: 20, maxWidth: 520, width: "100%", alignSelf: "center", paddingBottom: 48 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  h1: { fontFamily: SERIF, color: "#FFF", fontSize: 28, fontWeight: "700", marginBottom: 4 },
  hint: { color: "#71717A", fontSize: 12, marginBottom: 14 },
  w: { color: "#FFF", fontSize: 12, fontWeight: "600" }, d: { color: "#0D0D0F", fontSize: 12, fontWeight: "700" }, g: { color: "#22C55E", fontSize: 13, fontWeight: "700" }, m: { color: "#A1A1AA", fontSize: 12 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#18181B", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: "#27272A" },
  pillW: { backgroundColor: "#FFF", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999 },
  pillA: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#F59E0B", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999 },
  pillRed: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#EF4444", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999 },
  box: { backgroundColor: "#18181B", borderRadius: 16, padding: 24, alignItems: "center", borderWidth: 1, borderColor: "#27272A" },
    card: { backgroundColor: "#18181B", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#27272A", marginBottom: 12 },
  cardSel: { borderColor: "#F59E0B", backgroundColor: "#1F1D18" },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }, bgAmber: { backgroundColor: "#F59E0B" }, bgBlue: { backgroundColor: "#38BDF8" },
  statusPill: { backgroundColor: "#27272A", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 }, statusTxt: { color: "#E4E4E7", fontSize: 10, fontWeight: "700" },
  cust: { color: "#FFF", fontSize: 16, fontWeight: "700" }, cred: { color: "#F59E0B", fontSize: 13, fontWeight: "600", marginBottom: 8, marginTop: 2 },
  itemsBox: { backgroundColor: "#0D0D0F", borderRadius: 10, padding: 10, marginBottom: 8 }, itemTxt: { color: "#E4E4E7", fontSize: 13, marginBottom: 3 },
  total: { color: "#22C55E", fontSize: 15, fontWeight: "700" },
  cookBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, backgroundColor: "#F59E0B", height: 40, borderRadius: 999 },
  doneBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, backgroundColor: "#FFF", height: 40, borderRadius: 999 },
});

