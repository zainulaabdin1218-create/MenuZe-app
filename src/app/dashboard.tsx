import { useAuthActions } from "@convex-dev/auth/react";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "convex/react";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useRef } from "react";
import { ActivityIndicator, Image, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../../convex/_generated/api";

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

export default function RestaurantDashboardScreen() {
  const { signOut } = useAuthActions();
  const router = useRouter();
  const restaurant = useQuery(api.menu.getMyRestaurant);
  const waiterCalls = useQuery(api.menu.getMyWaiterCalls) || [];
  const orders = useQuery(api.menu.getMyOrders) || [];

  const activeAlerts = waiterCalls.filter((c) => c.status === "active").length;
  const pendingOrders = orders.filter((o) => o.status !== "completed").length;
  const prevAlertsRef = useRef<number | null>(null);
  const prevOrdersRef = useRef<number | null>(null);

  useEffect(() => {
    if (prevAlertsRef.current !== null && activeAlerts > prevAlertsRef.current) {
      playRingtone();
    }
    prevAlertsRef.current = activeAlerts;
  }, [activeAlerts]);

  useEffect(() => {
    if (prevOrdersRef.current !== null && pendingOrders > prevOrdersRef.current) {
      playRingtone();
    }
    prevOrdersRef.current = pendingOrders;
  }, [pendingOrders]);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {}
    if (Platform.OS === "web" && typeof window !== "undefined") {
      Object.keys(window.localStorage).forEach((k) => {
        if (k.toLowerCase().includes("convex")) window.localStorage.removeItem(k);
      });
      window.location.replace("/");
      return;
    }
    router.replace("/");
  };

  const ownerEmail = restaurant?.tagline || "MenuZe Owner Account";

  if (restaurant === undefined) {
    return e(SafeAreaView, { style: s.center }, e(ActivityIndicator, { size: "large", color: "#F59E0B" }));
  }

  return e(SafeAreaView, { style: s.safe },
    e(LinearGradient, { colors: ["#0D0D0F", "#141418", "#0A0A0C"], style: StyleSheet.absoluteFill }),
    e(ScrollView, { contentContainerStyle: s.scroll, showsVerticalScrollIndicator: false },
      e(View, { style: s.topBar },
        e(View, { style: s.badge }, e(View, { style: s.dot }), e(Text, { style: s.badgeTxt }, "MenuZe Studio")),
        e(TouchableOpacity, { onPress: handleSignOut, style: s.signOut }, e(Ionicons, { name: "log-out-outline", size: 16, color: "#A1A1AA" }), e(Text, { style: s.signOutTxt }, "Sign out"))
      ),
      e(View, { style: s.profileCard },
        e(View, { style: s.row },
          restaurant?.logoUrl ? e(Image, { source: { uri: restaurant.logoUrl }, style: s.logo }) : e(View, { style: s.logoFallback }, e(Ionicons, { name: "restaurant", size: 28, color: "#F59E0B" })),
          e(View, { style: s.flex1 }, e(Text, { style: s.name }, restaurant?.name || "My Restaurant"), e(Text, { style: s.email, numberOfLines: 1 }, ownerEmail)),
          e(TouchableOpacity, { onPress: () => router.push("/setup-profile"), style: s.editBtn }, e(Ionicons, { name: "pencil", size: 14, color: "#FFF" }), e(Text, { style: s.editTxt }, "Edit"))
        )
      ),
      e(Text, { style: s.heading }, "Workspace"),
      e(TouchableOpacity, { activeOpacity: 0.85, style: s.card, onPress: () => router.push("/menu-builder" as any) },
        e(View, { style: s.row },
          e(View, { style: s.iconAmber }, e(Ionicons, { name: "fast-food-outline", size: 24, color: "#F59E0B" })),
          e(View, { style: s.flex1 }, e(Text, { style: s.title }, "Add Menu & Categories"), e(Text, { style: s.desc }, "Create categories and add products with photos, videos, and descriptions.")),
          e(Ionicons, { name: "chevron-forward", size: 20, color: "#71717A" })
        )
      ),
      e(TouchableOpacity, { activeOpacity: 0.85, style: [s.card, { marginTop: 12 }] as any, onPress: () => restaurant?._id && router.push(`/menu/${restaurant._id}` as any) },
        e(View, { style: s.row },
          e(View, { style: s.iconBlue }, e(Ionicons, { name: "qr-code-outline", size: 24, color: "#38BDF8" })),
          e(View, { style: s.flex1 }, e(Text, { style: s.title }, "Restaurant Menu & QR Code"), e(Text, { style: s.desc }, "View live menu, shareable unique QR code, ordering cart & Call Waiter.")),
          e(Ionicons, { name: "chevron-forward", size: 20, color: "#71717A" })
        )
      ),
      e(TouchableOpacity, { activeOpacity: 0.85, style: [s.card, { marginTop: 12 }] as any, onPress: () => router.push("/waiter-alerts" as any) },
        e(View, { style: s.row },
          e(View, { style: s.iconRed }, e(Ionicons, { name: "notifications-outline", size: 24, color: "#EF4444" })),
          e(View, { style: s.flex1 },
            e(View, { style: s.titleRow }, e(Text, { style: s.title }, "Waiter Alerts"), activeAlerts > 0 ? e(View, { style: s.countRed }, e(Text, { style: s.countTxt }, `${activeAlerts} Active`)) : null),
            e(Text, { style: s.desc }, "Live table requests for bills, napkins, help, or custom diner messages.")
          ),
          e(Ionicons, { name: "chevron-forward", size: 20, color: "#71717A" })
        )
      ),
      e(TouchableOpacity, { activeOpacity: 0.85, style: [s.card, { marginTop: 12 }] as any, onPress: () => router.push("/orders" as any) },
        e(View, { style: s.row },
          e(View, { style: s.iconGreen }, e(Ionicons, { name: "receipt-outline", size: 24, color: "#22C55E" })),
          e(View, { style: s.flex1 },
            e(View, { style: s.titleRow }, e(Text, { style: s.title }, "Orders Placed"), pendingOrders > 0 ? e(View, { style: s.countGreen }, e(Text, { style: s.countTxt }, `${pendingOrders} New`)) : null),
            e(Text, { style: s.desc }, "Incoming Dine-In & Take Away orders with customer names, tables & totals.")
          ),
          e(Ionicons, { name: "chevron-forward", size: 20, color: "#71717A" })
        )
      )
    )
  );
}

const s = StyleSheet.create({
  center: { flex: 1, backgroundColor: "#0D0D0F", alignItems: "center", justifyContent: "center" },
  safe: { flex: 1, backgroundColor: "#0D0D0F" },
  scroll: { padding: 20, maxWidth: 520, width: "100%", alignSelf: "center", paddingBottom: 48 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
  badge: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#18181B", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: "#27272A" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#22C55E" },
  badgeTxt: { color: "#E4E4E7", fontSize: 12, fontWeight: "600" },
  signOut: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.05)" },
  signOutTxt: { color: "#A1A1AA", fontSize: 13, fontWeight: "500" },
  profileCard: { backgroundColor: "#18181B", borderRadius: 22, padding: 18, borderWidth: 1, borderColor: "#27272A", marginBottom: 26 },
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  flex1: { flex: 1 },
  logo: { width: 60, height: 60, borderRadius: 30, borderWidth: 1.5, borderColor: "#27272A" },
  logoFallback: { width: 60, height: 60, borderRadius: 30, backgroundColor: "rgba(245,158,11,0.14)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(245,158,11,0.3)" },
  name: { fontFamily: SERIF, color: "#FFFFFF", fontSize: 22, fontWeight: "700" },
  email: { color: "#A1A1AA", fontSize: 13, marginTop: 3 },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#27272A", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  editTxt: { color: "#FFFFFF", fontSize: 12, fontWeight: "600" },
  heading: { fontFamily: SERIF, color: "#FFFFFF", fontSize: 20, fontWeight: "700", marginBottom: 14 },
  card: { backgroundColor: "#18181B", borderRadius: 18, padding: 18, borderWidth: 1, borderColor: "#27272A" },
  iconAmber: { width: 46, height: 46, borderRadius: 14, backgroundColor: "rgba(245,158,11,0.14)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(245,158,11,0.28)" },
  iconBlue: { width: 46, height: 46, borderRadius: 14, backgroundColor: "rgba(56,189,248,0.14)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(56,189,248,0.28)" },
  iconRed: { width: 46, height: 46, borderRadius: 14, backgroundColor: "rgba(239,68,68,0.14)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(239,68,68,0.28)" },
  iconGreen: { width: 46, height: 46, borderRadius: 14, backgroundColor: "rgba(34,197,94,0.14)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(34,197,94,0.28)" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
    title: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  desc: { color: "#A1A1AA", fontSize: 13, lineHeight: 19 },
  countRed: { backgroundColor: "#EF4444", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  countGreen: { backgroundColor: "#22C55E", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  countTxt: { color: "#0D0D0F", fontSize: 11, fontWeight: "700" },
});

