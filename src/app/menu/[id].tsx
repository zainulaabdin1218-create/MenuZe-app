import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Platform, ScrollView, Share, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";

const e = React.createElement;
const SERIF = Platform.select({ ios: "Georgia", android: "serif", web: "Georgia, 'Times New Roman', serif" });
const PROD_URL = ["https://menuze-app-tu5z", "vercel", "app"].join(".");
const WAITER_OPTS = ["Need Help", "Want Bill", "Need Napkins / Dishes"];

function DishVideo({ uri, h = 120 }: { uri: string; h?: number }) {
  if (Platform.OS === "web") return e("video", { src: uri, controls: true, playsInline: true, style: { width: "100%", height: h, borderRadius: 12, backgroundColor: "#000", objectFit: "cover" } });
  const player = useVideoPlayer(uri, (p) => { p.loop = false; });
  return e(VideoView, { player, style: { width: "100%", height: h, borderRadius: 12 }, nativeControls: true });
}

export default function RestaurantMenuAndQrScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const profile = useQuery(api.menu.getMyRestaurant);
  const data = useQuery(api.menu.getMenuData, id ? { restaurantId: id as Id<"restaurants"> } : "skip");
  const placeOrder = useMutation(api.menu.placeOrder);
  const cancelOrder = useMutation(api.menu.cancelCustomerOrder);
  const callWaiter = useMutation(api.menu.callWaiter);

  const [catId, setCatId] = useState<Id<"categories"> | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [previewDish, setPreviewDish] = useState<any | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderType, setOrderType] = useState<"dine-in" | "takeaway">("dine-in");
  const [custName, setCustName] = useState("");
  const [tableNo, setTableNo] = useState("");
  const [phoneNo, setPhoneNo] = useState("");
  const [cart, setCart] = useState<Record<string, { name: string; price: string; qty: number }>>({});
  const [waiterOpen, setWaiterOpen] = useState(false);
  const [wPreset, setWPreset] = useState("Need Help");
  const [wCustom, setWCustom] = useState("");
  const [wName, setWName] = useState("");
  const [wTable, setWTable] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastCallId, setLastCallId] = useState<Id<"waiterCalls"> | null>(null);
  const [myOrderIds, setMyOrderIds] = useState<Id<"orders">[]>([]);
  const [now, setNow] = useState(Date.now());

  const liveCall = useQuery(api.menu.getWaiterCallStatus, lastCallId ? { callId: lastCallId } : "skip");
  const myOrders = useQuery(api.menu.getCustomerOrders, myOrderIds.length > 0 ? { orderIds: myOrderIds } : "skip") || [];

  useEffect(() => {
    if (!myOrders.some((o) => o.status !== "completed")) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [myOrders]);

  const fmtClock = (createdAt: number) => {
    const sec = Math.max(0, Math.floor((now - createdAt) / 1000));
    return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  };

  const cats = data?.categories || [];
  const prods = data?.products || [];
  useEffect(() => { if (cats.length > 0 && (!catId || !cats.some((c) => c._id === catId))) setCatId(cats[0]._id); }, [cats, catId]);

  const curCat = cats.find((c) => c._id === catId) || cats[0];
  const curProds = curCat ? prods.filter((p) => p.categoryId === curCat._id) : [];
  const title = (data as any)?.restaurant?.name || profile?.name || "MenuZe Restaurant";
  const logo = (data as any)?.restaurant?.logoUrl || profile?.logoUrl || null;
  const menuUrl = Platform.OS === "web" && typeof window !== "undefined" && window.location.hostname !== "localhost" ? window.location.href : `${PROD_URL}/menu/${id}`;

  const resetOrderFields = () => { setCustName(""); setTableNo(""); setPhoneNo(""); setOrderType("dine-in"); };
  const closeOrderModal = () => { resetOrderFields(); setCheckoutOpen(false); };

  const onShare = async () => {
    try {
      if (Platform.OS === "web" && navigator.share) await navigator.share({ title: `${title} Menu`, url: menuUrl });
      else if (Platform.OS === "web" && navigator.clipboard) { await navigator.clipboard.writeText(menuUrl); window.alert("Menu QR link copied!"); }
      else await Share.share({ message: `${title} Digital Menu: ${menuUrl}` });
    } catch {}
  };

  const addAndPreviewOrder = (p: any) => {
    setCart((prev) => ({ ...prev, [p._id]: { name: p.name, price: p.price, qty: (prev[p._id]?.qty || 0) + 1 } }));
    resetOrderFields(); setPreviewDish(null); setCheckoutOpen(true);
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) => {
      const next = { ...prev }; const q = (next[key]?.qty || 0) + delta;
      if (q <= 0) delete next[key]; else next[key] = { ...next[key], qty: q };
      return next;
    });
  };

  const cartEntries = Object.entries(cart);
  const cartItems = Object.values(cart);
  const totalQty = cartItems.reduce((sum, i) => sum + i.qty, 0);
  const totalAmount = cartItems.reduce((sum, i) => sum + (parseFloat(i.price) || 0) * i.qty, 0);
  const phoneDigits = phoneNo.replace(/\D/g, "");
  const isValidOrder = cartItems.length > 0 && custName.trim().length > 0 && (orderType === "dine-in" ? tableNo.trim().length > 0 : phoneDigits.length === 11);

  const onSubmitOrder = async () => {
    if (!id || !isValidOrder) return;
    setBusy(true);
    try {
      const ordId = await placeOrder({ restaurantId: id as Id<"restaurants">, orderType, customerName: custName.trim(), tableNumber: orderType === "dine-in" ? tableNo.trim() : undefined, phoneNumber: orderType === "takeaway" ? phoneDigits : undefined, items: cartItems, totalAmount });
      setMyOrderIds((prev) => [ordId, ...prev]); setCart({}); resetOrderFields();
    } catch (err: any) { Alert.alert("Error", err?.message || "Failed"); } finally { setBusy(false); }
  };

  const onCancelOrder = async (ordId: Id<"orders">) => {
    await cancelOrder({ orderId: ordId });
    setMyOrderIds((prev) => prev.filter((x) => x !== ordId));
  };

  const finalWaiterMsg = wCustom.trim() ? wCustom.trim() : wPreset;
  const isValidWaiter = finalWaiterMsg.length > 0 && wName.trim().length > 0 && wTable.trim().length > 0;
  const onSendWaiter = async () => {
    if (!id || !isValidWaiter) return;
    setBusy(true);
    try {
      const callId = await callWaiter({ restaurantId: id as Id<"restaurants">, tableNumber: wTable.trim(), customerName: wName.trim(), requestType: finalWaiterMsg });
      setLastCallId(callId); setWCustom(""); setWName(""); setWTable(""); setWaiterOpen(false);
    } catch (err: any) { Alert.alert("Error", err?.message || "Failed"); } finally { setBusy(false); }
  };

  if (data === undefined) return e(SafeAreaView, { style: s.safe }, e(ActivityIndicator, { size: "large", color: "#F59E0B", style: { marginTop: 80 } }));
  const activeOrdersCount = myOrders.filter((o) => o.status !== "completed").length + totalQty;

  return e(SafeAreaView, { style: s.safe },
    e(ScrollView, { contentContainerStyle: s.scroll },
      e(View, { style: s.row },
        profile ? e(TouchableOpacity, { onPress: () => router.replace("/dashboard"), style: s.pill }, e(Text, { style: s.w }, "← Dashboard")) : e(View, null),
        e(View, { style: { flexDirection: "row", gap: 6, flexWrap: "wrap" } },
          e(TouchableOpacity, { onPress: () => { resetOrderFields(); setCheckoutOpen(true); }, style: s.pillG }, e(Ionicons, { name: "receipt", size: 13, color: "#0D0D0F" }), e(Text, { style: s.d }, `Orders${activeOrdersCount > 0 ? ` (${activeOrdersCount})` : ""}`)),
          e(TouchableOpacity, { onPress: () => setWaiterOpen(true), style: s.pillA }, e(Ionicons, { name: "notifications", size: 13, color: "#0D0D0F" }), e(Text, { style: s.d }, "Call Waiter")),
          e(TouchableOpacity, { onPress: () => setQrOpen(true), style: s.pillW }, e(Ionicons, { name: "qr-code", size: 13, color: "#0D0D0F" }), e(Text, { style: s.d }, "QR"))
        )
      ),
      liveCall ? e(View, { style: [s.header, { borderColor: liveCall.status === "resolved" ? "#22C55E" : "#F59E0B", paddingVertical: 10 }] as any },
        e(Ionicons, { name: liveCall.status === "resolved" ? "checkmark-circle" : "time", size: 18, color: liveCall.status === "resolved" ? "#22C55E" : "#F59E0B" }),
        e(Text, { style: [s.w, { flex: 1 }] as any }, liveCall.status === "resolved" ? `✓ Waiter attended your request for ${liveCall.tableNumber}!` : `Waiting for waiter (${liveCall.tableNumber}: ${liveCall.requestType})...`),
        e(TouchableOpacity, { onPress: () => setLastCallId(null) }, e(Ionicons, { name: "close", size: 16, color: "#A1A1AA" }))
      ) : null,
      e(View, { style: s.header }, logo ? e(Image, { source: { uri: logo }, style: s.logo }) : e(View, { style: s.logo }, e(Ionicons, { name: "restaurant", size: 24, color: "#F59E0B" })), e(View, { style: { flex: 1 } }, e(Text, { style: s.h1 }, title), e(Text, { style: s.m }, "Digital Menu • Tap any dish for details"))),
      e(ScrollView, { horizontal: true, showsHorizontalScrollIndicator: false, style: { marginBottom: 14 } }, cats.map((c) => e(TouchableOpacity, { key: c._id, onPress: () => setCatId(c._id), style: [s.pill, c._id === curCat?._id && s.pillW, { marginRight: 8 }] as any }, e(Text, { style: c._id === curCat?._id ? s.d : s.w }, c.name)))),
            curProds.length === 0 ? e(View, { style: s.box }, e(Text, { style: s.m }, "No items in this category yet.")) : e(View, { style: s.grid }, curProds.map((p) => e(View, { key: p._id, style: s.card },
        e(TouchableOpacity, { activeOpacity: 0.85, onPress: () => setPreviewDish(p) },
          p.videoUrl ? e(DishVideo, { uri: p.videoUrl }) : p.imageUrl ? e(Image, { source: { uri: p.imageUrl }, style: s.img }) : e(View, { style: s.img }, e(Ionicons, { name: "fast-food-outline", size: 26, color: "#52525B" })),
          e(Text, { style: s.cTitle, numberOfLines: 1 }, p.name),
          e(View, { style: s.pRow }, e(Text, { style: s.a }, `Rs. ${p.price}`), curCat ? e(View, { style: s.tag }, e(Text, { style: s.tagT }, curCat.name)) : null),
          p.description ? e(Text, { style: s.m, numberOfLines: 2 }, p.description) : null
        ),
        e(TouchableOpacity, { onPress: () => addAndPreviewOrder(p), style: s.addBtn }, e(Text, { style: s.d }, cart[p._id] ? `+ Add (${cart[p._id].qty})` : "+ Add"))
      )))
    ),
    e(Modal, { visible: !!previewDish, transparent: true, animationType: "fade" }, e(View, { style: s.ov }, previewDish ? e(View, { style: s.box },
      previewDish.videoUrl ? e(DishVideo, { uri: previewDish.videoUrl, h: 200 }) : previewDish.imageUrl ? e(Image, { source: { uri: previewDish.imageUrl }, style: { width: "100%", height: 200, borderRadius: 14 } }) : null,
      e(Text, { style: [s.h1, { marginTop: 12 }] as any }, previewDish.name),
      e(Text, { style: [s.a, { fontSize: 16, marginTop: 4 }] as any }, `Rs. ${previewDish.price}`),
      e(Text, { style: [s.m, { fontSize: 13, lineHeight: 19, marginTop: 8 }] as any }, previewDish.description || "Freshly prepared to order."),
      e(View, { style: [s.row, { marginTop: 16, marginBottom: 0 }] as any }, e(TouchableOpacity, { onPress: () => setPreviewDish(null), style: s.pill }, e(Text, { style: s.w }, "Close")), e(TouchableOpacity, { onPress: () => addAndPreviewOrder(previewDish), style: s.pillA }, e(Text, { style: s.d }, "+ Add to Order")))
    ) : null)),
    e(Modal, { visible: checkoutOpen, transparent: true, animationType: "slide" }, e(View, { style: s.ov }, e(ScrollView, { contentContainerStyle: { flexGrow: 1, justifyContent: "center" } }, e(View, { style: s.box },
      e(View, { style: s.row }, e(Text, { style: [s.h1, { fontSize: 20 }] as any }, cartEntries.length > 0 ? "Checkout Cart" : "Your Orders"), e(TouchableOpacity, { onPress: closeOrderModal }, e(Ionicons, { name: "close", size: 22, color: "#A1A1AA" }))),
      cartEntries.length > 0 ? e(View, null,
        e(View, { style: s.segRow },
          e(TouchableOpacity, { onPress: () => setOrderType("dine-in"), style: [s.segBtn, orderType === "dine-in" && s.segOn] as any }, e(Text, { style: orderType === "dine-in" ? s.d : s.w }, "Dine-In")),
          e(TouchableOpacity, { onPress: () => setOrderType("takeaway"), style: [s.segBtn, orderType === "takeaway" && s.segOn] as any }, e(Text, { style: orderType === "takeaway" ? s.d : s.w }, "Take Away"))
        ),
        cartEntries.map(([k, item]) => e(View, { key: k, style: s.cartRow }, e(Text, { style: [s.w, { flex: 1 }] as any }, `${item.name} (Rs. ${item.price})`), e(TouchableOpacity, { onPress: () => updateQty(k, -1), style: s.qtyBtn }, e(Text, { style: s.w }, "-")), e(Text, { style: [s.w, { marginHorizontal: 8 }] as any }, `${item.qty}`), e(TouchableOpacity, { onPress: () => updateQty(k, 1), style: s.qtyBtn }, e(Text, { style: s.w }, "+")))),
        e(View, { style: [s.row, { marginVertical: 8 }] as any }, e(Text, { style: s.a }, `Total: Rs. ${totalAmount}`), e(TouchableOpacity, { onPress: () => { setCart({}); closeOrderModal(); }, style: s.cancelSm }, e(Text, { style: s.cancelTxt }, "Cancel / Clear Cart"))),
        e(TextInput, { value: custName, onChangeText: setCustName, placeholder: "Your Name (Required)", placeholderTextColor: "#666", style: s.inp }),
        orderType === "dine-in" ? e(TextInput, { value: tableNo, onChangeText: setTableNo, placeholder: "Table Number (e.g. Table 4)", placeholderTextColor: "#666", style: s.inp }) : e(View, null, e(TextInput, { value: phoneNo, onChangeText: setPhoneNo, placeholder: "11-Digit Mobile Number (03XXXXXXXXX)", placeholderTextColor: "#666", keyboardType: "phone-pad", maxLength: 11, style: s.inp }), phoneDigits.length > 0 && phoneDigits.length !== 11 ? e(Text, { style: { color: "#EF4444", fontSize: 11, marginBottom: 6 } }, `Enter exact 11 digits (${phoneDigits.length}/11)`) : null),
        e(TouchableOpacity, { onPress: onSubmitOrder, disabled: !isValidOrder || busy, style: [s.ordBtn, (!isValidOrder || busy) && { opacity: 0.4 }] as any }, e(Text, { style: s.d }, busy ? "Placing Order..." : "Confirm & Place Order"))
      ) : myOrders.length === 0 ? e(Text, { style: [s.m, { marginBottom: 12 }] as any }, "No items in your cart or orders yet.") : null,
      myOrders.length > 0 ? e(View, { style: cartEntries.length > 0 ? { marginTop: 16, borderTopWidth: 1, borderTopColor: "#27272A", paddingTop: 12 } : undefined },
        e(Text, { style: [s.w, { marginBottom: 8 }] as any }, "Active & Recent Orders"),
        myOrders.map((o) => e(View, { key: o._id, style: s.cartRow },
          e(View, { style: { flex: 1 } }, e(Text, { style: s.w }, o.items.map((i) => `${i.qty}x ${i.name}`).join(", ")), e(Text, { style: o.status === "completed" ? s.gTxt : s.a }, `${o.status.toUpperCase()} • ${o.status === "completed" ? "Done" : fmtClock(o.createdAt)}`)),
          o.status !== "completed" ? e(TouchableOpacity, { onPress: () => onCancelOrder(o._id), style: s.cancelSm }, e(Text, { style: s.cancelTxt }, "Cancel Order")) : null
        ))
      ) : null
    )))),
    e(Modal, { visible: waiterOpen, transparent: true, animationType: "slide" }, e(View, { style: s.ov }, e(View, { style: s.box },
      e(View, { style: s.row }, e(Text, { style: [s.h1, { fontSize: 20 }] as any }, "Call a Waiter"), e(TouchableOpacity, { onPress: () => setWaiterOpen(false) }, e(Ionicons, { name: "close", size: 22, color: "#A1A1AA" }))),
      WAITER_OPTS.map((opt) => e(TouchableOpacity, { key: opt, onPress: () => { setWPreset(opt); setWCustom(""); }, style: [s.optRow, !wCustom.trim() && wPreset === opt && s.optOn] as any }, e(Ionicons, { name: !wCustom.trim() && wPreset === opt ? "radio-button-on" : "radio-button-off", size: 16, color: "#F59E0B" }), e(Text, { style: s.w }, opt))),
      e(TextInput, { value: wCustom, onChangeText: setWCustom, placeholder: "Or write your own message (what do you need?)", placeholderTextColor: "#666", style: [s.inp, { marginTop: 6 }] as any }),
      e(TextInput, { value: wName, onChangeText: setWName, placeholder: "Your Name (Required)", placeholderTextColor: "#666", style: s.inp }),
      e(TextInput, { value: wTable, onChangeText: setWTable, placeholder: "Table Number (e.g. Table 3)", placeholderTextColor: "#666", style: s.inp }),
      e(TouchableOpacity, { onPress: onSendWaiter, disabled: !isValidWaiter || busy, style: [s.ordBtn, (!isValidWaiter || busy) && { opacity: 0.4 }] as any }, e(Text, { style: s.d }, busy ? "Sending..." : "Send Request to Waiter"))
    ))),
    e(Modal, { visible: qrOpen, transparent: true, animationType: "fade" }, e(View, { style: s.ov }, e(View, { style: s.box },
      e(Text, { style: [s.h1, { textAlign: "center", fontSize: 22 }] as any }, title),
      e(Text, { style: [s.m, { textAlign: "center", marginBottom: 12 }] as any }, "Scan with camera to open menu & order"),
      e(View, { style: s.qrBox }, e(QRCode, { value: menuUrl, size: 180 })),
      e(Text, { style: [s.m, { textAlign: "center", marginVertical: 10 }] as any, numberOfLines: 1 }, menuUrl),
      e(View, { style: s.row }, e(TouchableOpacity, { onPress: () => setQrOpen(false), style: s.pill }, e(Text, { style: s.w }, "Close")), e(TouchableOpacity, { onPress: onShare, style: s.pillA }, e(Ionicons, { name: "share-social", size: 15, color: "#0D0D0F" }), e(Text, { style: s.d }, "Share Link")))
    )))
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0D0D0F" },
  scroll: { padding: 16, maxWidth: 560, width: "100%", alignSelf: "center", paddingBottom: 60 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#18181B", padding: 14, borderRadius: 18, borderWidth: 1, borderColor: "#27272A", marginBottom: 16 },
  logo: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#27272A", alignItems: "center", justifyContent: "center" },
  h1: { fontFamily: SERIF, color: "#FFF", fontSize: 24, fontWeight: "700" },
  w: { color: "#FFF", fontSize: 13, fontWeight: "600" },
  d: { color: "#0D0D0F", fontSize: 12, fontWeight: "700" },
  a: { color: "#F59E0B", fontSize: 12, fontWeight: "700" },
  gTxt: { color: "#22C55E", fontSize: 12, fontWeight: "700" },
  m: { color: "#A1A1AA", fontSize: 11, marginTop: 4 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#18181B", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: "#27272A" },
  pillW: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#FFF", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999 },
  pillA: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#F59E0B", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999 },
  pillG: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#22C55E", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  card: { width: "48.2%", backgroundColor: "#18181B", borderRadius: 16, padding: 10, borderWidth: 1, borderColor: "#27272A", marginBottom: 12, justifyContent: "space-between" },
  img: { width: "100%", height: 120, borderRadius: 10, backgroundColor: "#121215", alignItems: "center", justifyContent: "center" },
  cTitle: { color: "#FFF", fontSize: 15, fontWeight: "700", marginTop: 8 },
  pRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, flexWrap: "wrap" },
  tag: { backgroundColor: "rgba(245,158,11,0.14)", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  tagT: { color: "#F59E0B", fontSize: 10, fontWeight: "700" },
  cancelSm: { backgroundColor: "rgba(239,68,68,0.18)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  cancelTxt: { color: "#EF4444", fontSize: 10, fontWeight: "700" },
  addBtn: { backgroundColor: "#FFF", height: 34, borderRadius: 999, alignItems: "center", justifyContent: "center", marginTop: 8 },
  box: { backgroundColor: "#18181B", borderRadius: 20, padding: 18, borderWidth: 1, borderColor: "#27272A", width: "100%", maxWidth: 400, alignSelf: "center" },
  qrBox: { backgroundColor: "#FFF", padding: 16, borderRadius: 18, alignSelf: "center" },
  ov: { flex: 1, backgroundColor: "rgba(0,0,0,0.82)", justifyContent: "center", padding: 18 },
  ordBtn: { backgroundColor: "#FFF", height: 48, borderRadius: 999, alignItems: "center", justifyContent: "center", marginTop: 10 },
  segRow: { flexDirection: "row", backgroundColor: "#0D0D0F", borderRadius: 999, padding: 4, marginBottom: 12 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: "center" },
  segOn: { backgroundColor: "#F59E0B" },
  optRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#0D0D0F", padding: 12, borderRadius: 12, borderWidth: 1, borderColor: "#27272A", marginBottom: 8 },
  optOn: { borderColor: "#F59E0B" },
  cartRow: { flexDirection: "row", alignItems: "center", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#27272A" },
  qtyBtn: { width: 26, height: 26, borderRadius: 13, backgroundColor: "#27272A", alignItems: "center", justifyContent: "center" },
  inp: { backgroundColor: "#0D0D0F", borderWidth: 1, borderColor: "#27272A", borderRadius: 10, padding: 11, color: "#FFF", fontSize: 13, marginBottom: 8 },
});
