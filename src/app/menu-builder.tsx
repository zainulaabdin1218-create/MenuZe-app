import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

const e = React.createElement;
const SERIF = Platform.select({ ios: "Georgia", android: "serif", web: "Georgia, 'Times New Roman', serif" });

function DishVideo({ uri }: { uri: string }) {
  if (Platform.OS === "web") return e("video", { src: uri, controls: true, playsInline: true, style: { width: "100%", height: 180, borderRadius: 12, marginTop: 10, backgroundColor: "#000", objectFit: "cover" } });
  const player = useVideoPlayer(uri, (p) => { p.loop = false; });
  return e(VideoView, { player, style: { width: "100%", height: 180, borderRadius: 12, marginTop: 10 }, nativeControls: true });
}

export default function MenuBuilderScreen() {
  const router = useRouter();
  const restaurant = useQuery(api.menu.getMyRestaurant);
  const menuData = useQuery(api.menu.getMenuData, restaurant?._id ? { restaurantId: restaurant._id } : "skip");
  const addCat = useMutation(api.menu.addCategory);
  const delCat = useMutation(api.menu.deleteCategory);
  const addProd = useMutation(api.menu.addProduct);
  const delProd = useMutation(api.menu.deleteProduct);

  const [catId, setCatId] = useState<Id<"categories"> | null>(null);
  const [catOpen, setCatOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [prodOpen, setProdOpen] = useState(false);
  const [pName, setPName] = useState("");
  const [pPrice, setPPrice] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [img, setImg] = useState<string | null>(null);
  const [vid, setVid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const cats = menuData?.categories || [];
  const prods = menuData?.products || [];
  useEffect(() => { if (cats.length > 0 && (!catId || !cats.some((c) => c._id === catId))) setCatId(cats[0]._id); }, [cats, catId]);

  const curCat = cats.find((c) => c._id === catId) || cats[0];
  const curProds = curCat ? prods.filter((p) => p.categoryId === curCat._id) : [];

  const notify = (msg: string) => { if (Platform.OS === "web") window.alert(msg); else Alert.alert("Notice", msg); };
  const openCatModal = () => { setCatName(""); setCatOpen(true); };
  const closeCatModal = () => { setCatName(""); setCatOpen(false); };
  const openProdModal = () => { setPName(""); setPPrice(""); setPDesc(""); setImg(null); setVid(null); setProdOpen(true); };
  const closeProdModal = () => { setPName(""); setPPrice(""); setPDesc(""); setImg(null); setVid(null); setProdOpen(false); };

  const uploadToCloudinary = async (uri: string, kind: "image" | "video"): Promise<string> => {
    const form = new FormData();
    if (Platform.OS === "web") {
      const blob = await (await fetch(uri)).blob();
      form.append("file", blob);
    } else {
      form.append("file", { uri, name: `upload.${kind === "video" ? "mp4" : "jpg"}`, type: kind === "video" ? "video/mp4" : "image/jpeg" } as any);
    }
    form.append("upload_preset", "menuze_preset");
    const host = ["api", "cloudinary", "com"].join(".");
    const res = await fetch(`https://${host}/v1_1/azqqdcix/${kind}/upload`, {
      method: "POST",
      body: form,
    });
    const json = await res.json();
    if (!json.secure_url) throw new Error(json.error?.message || "Cloudinary upload failed");
    return json.secure_url;
  };

  const saveCat = async () => {
    if (!catName.trim() || !restaurant?._id) return;
    setBusy(true);
    try { const id = await addCat({ restaurantId: restaurant._id, name: catName.trim() }); setCatId(id); closeCatModal(); }
    catch (err: any) { notify(err?.message || "Failed to create category"); } finally { setBusy(false); }
  };

  const pick = async (type: "images" | "videos") => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: [type], allowsEditing: type === "images", quality: 0.8 });
    if (!res.canceled && res.assets?.length) { if (type === "images") setImg(res.assets[0].uri); else setVid(res.assets[0].uri); }
  };

  const saveProd = async () => {
    if (!pName.trim() || !pPrice.trim() || !restaurant?._id || !curCat) { notify("Please enter both Product Name and Price."); return; }
    setBusy(true);
    try {
      const imageUrl = img ? await uploadToCloudinary(img, "image") : undefined;
      const videoUrl = vid ? await uploadToCloudinary(vid, "video") : undefined;
      await addProd({ restaurantId: restaurant._id, categoryId: curCat._id, name: pName.trim(), price: pPrice.trim(), description: pDesc.trim(), imageUrl, videoUrl });
      closeProdModal();
    } catch (err: any) { notify(err?.message || "Failed to save product"); } finally { setBusy(false); }
  };

  if (restaurant === undefined) return e(SafeAreaView, { style: s.safe }, e(ActivityIndicator, { size: "large", color: "#F59E0B", style: { marginTop: 80 } }));

  return e(SafeAreaView, { style: s.safe },
    e(ScrollView, { contentContainerStyle: s.scroll },
      e(View, { style: s.row }, e(TouchableOpacity, { onPress: () => router.back(), style: s.pill }, e(Text, { style: s.w }, "← Dashboard")), e(Text, { style: s.a }, restaurant?.name || "MenuZe")),
      e(Text, { style: s.h1 }, "Menu & Categories"),
      e(View, { style: s.row }, e(Text, { style: s.w }, "Categories"), e(TouchableOpacity, { onPress: openCatModal, style: s.pillW }, e(Text, { style: s.d }, "+ Category"))),
      cats.length === 0 ? e(View, { style: s.box }, e(Text, { style: s.m }, "Tap + Category to add Mains, Desserts, or Drinks.")) : e(View, null,
        e(ScrollView, { horizontal: true, style: { marginBottom: 14 } }, cats.map((c) => e(View, { key: c._id, style: [s.pill, c._id === curCat?._id && s.pillW, { marginRight: 8 }] as any }, e(TouchableOpacity, { onPress: () => setCatId(c._id) }, e(Text, { style: c._id === curCat?._id ? s.d : s.w }, c.name)), e(TouchableOpacity, { onPress: () => delCat({ categoryId: c._id }) }, e(Text, { style: s.m }, " ✕"))))),
        e(View, { style: s.row }, e(Text, { style: s.w }, `${curCat?.name} Items`), e(TouchableOpacity, { onPress: openProdModal, style: s.pillA }, e(Text, { style: s.d }, "+ Product"))),
        curProds.length === 0 ? e(View, { style: s.box }, e(Text, { style: s.m }, `No items in ${curCat?.name} yet.`)) : curProds.map((p) => e(View, { key: p._id, style: s.card },
          e(View, { style: { flexDirection: "row", gap: 12 } }, p.imageUrl ? e(Image, { source: { uri: p.imageUrl }, style: s.img }) : null, e(View, { style: { flex: 1 } }, e(View, { style: s.row }, e(Text, { style: s.w }, p.name), e(TouchableOpacity, { onPress: () => delProd({ productId: p._id }) }, e(Ionicons, { name: "trash-outline", size: 16, color: "#EF4444" }))), e(Text, { style: s.a }, `Rs. ${p.price}`), p.description ? e(Text, { style: s.m }, p.description) : null)),
          p.videoUrl ? e(DishVideo, { uri: p.videoUrl }) : null
        ))
      )
    ),
    e(Modal, { visible: catOpen, transparent: true }, e(View, { style: s.ov }, e(View, { style: s.box }, e(Text, { style: s.w }, "New Category"), e(TextInput, { value: catName, onChangeText: setCatName, placeholder: "Category name", placeholderTextColor: "#666", style: s.inp }), e(View, { style: s.row }, e(TouchableOpacity, { onPress: closeCatModal, style: s.pill }, e(Text, { style: s.w }, "Cancel")), e(TouchableOpacity, { onPress: saveCat, disabled: busy, style: s.pillW }, e(Text, { style: s.d }, busy ? "..." : "Create")))))),
    e(Modal, { visible: prodOpen, transparent: true }, e(View, { style: s.ov }, e(View, { style: s.box }, e(Text, { style: s.w }, `Add to ${curCat?.name}`), e(TextInput, { value: pName, onChangeText: setPName, placeholder: "Product Name", placeholderTextColor: "#666", style: s.inp }), e(TextInput, { value: pPrice, onChangeText: setPPrice, placeholder: "Price (Rs.)", placeholderTextColor: "#666", keyboardType: "numeric", style: s.inp }), e(TextInput, { value: pDesc, onChangeText: setPDesc, placeholder: "Description", placeholderTextColor: "#666", multiline: true, style: [s.inp, { height: 68 }] as any }), e(View, { style: s.row }, e(TouchableOpacity, { onPress: () => pick("images"), style: s.pill }, e(Text, { style: s.w }, img ? "Photo ✓" : "+ Photo")), e(TouchableOpacity, { onPress: () => pick("videos"), style: s.pill }, e(Text, { style: s.a }, vid ? "Video ✓" : "+ Video"))), e(View, { style: s.row }, e(TouchableOpacity, { onPress: closeProdModal, style: s.pill }, e(Text, { style: s.w }, "Cancel")), e(TouchableOpacity, { onPress: saveProd, disabled: busy, style: s.pillW }, e(Text, { style: s.d }, busy ? "..." : "Save"))))))
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0D0D0F" }, scroll: { padding: 20, maxWidth: 500, width: "100%", alignSelf: "center" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  h1: { fontFamily: SERIF, color: "#FFF", fontSize: 28, fontWeight: "700", marginBottom: 18 },
  w: { color: "#FFF", fontSize: 14, fontWeight: "600" }, d: { color: "#0D0D0F", fontSize: 13, fontWeight: "700" },
  a: { color: "#F59E0B", fontSize: 13, fontWeight: "700" }, m: { color: "#A1A1AA", fontSize: 12, marginTop: 4 },
  pill: { flexDirection: "row", alignItems: "center", backgroundColor: "#18181B", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: "#27272A" },
  pillW: { backgroundColor: "#FFF", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
    pillA: { backgroundColor: "#F59E0B", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  box: { backgroundColor: "#18181B", borderRadius: 16, padding: 18, borderWidth: 1, borderColor: "#27272A", width: "100%", maxWidth: 400, alignSelf: "center" },
  card: { backgroundColor: "#18181B", borderRadius: 14, padding: 12, borderWidth: 1, borderColor: "#27272A", marginBottom: 10 },
  img: { width: 64, height: 64, borderRadius: 10 }, ov: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "center", padding: 20 },
  inp: { backgroundColor: "#0D0D0F", borderWidth: 1, borderColor: "#27272A", borderRadius: 10, padding: 12, color: "#FFF", marginVertical: 8 },
});
