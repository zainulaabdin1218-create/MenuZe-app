import { useAuthActions } from "@convex-dev/auth/react";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../../convex/_generated/api";

const CLOUD_NAME = "azqqdcix";
const UPLOAD_PRESET = "menuze_unsigned";
const CLOUDINARY_HOST = ["https://api", "cloudinary", "com"].join(".");

const SERIF = Platform.select({
  ios: "Georgia",
  android: "serif",
  web: "Georgia, 'Times New Roman', serif",
});

export default function SetupProfileScreen() {
  const router = useRouter();
  const { signOut } = useAuthActions();
  const existing = useQuery(api.menu.getMyRestaurant);
  const saveProfile = useMutation(api.menu.saveRestaurantProfile);

  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [logoUri, setLogoUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setName(existing.name || "");
      setTagline(existing.tagline || "");
      if (existing.logoUrl) setLogoUri(existing.logoUrl);
    }
  }, [existing]);

  const handleLogout = async () => {
    await signOut();
    router.replace("/");
  };

  const pickLogo = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]) {
      setLogoUri(res.assets[0].uri);
    }
  };

  const uploadToCloudinary = async (uri: string): Promise<string> => {
    if (uri.startsWith("https://")) return uri;
    const form = new FormData();
    if (Platform.OS === "web") {
      const blob = await (await fetch(uri)).blob();
      form.append("file", blob);
    } else {
      form.append("file", { uri, type: "image/jpeg", name: "logo.jpg" } as any);
    }
    form.append("upload_preset", UPLOAD_PRESET);
    const resp = await fetch(
      `${CLOUDINARY_HOST}/v1_1/${CLOUD_NAME}/image/upload`,
      {
        method: "POST",
        body: form,
      }
    );
    const data = await resp.json();
    if (!data.secure_url) {
      throw new Error(data.error?.message || "Logo upload failed");
    }
    return data.secure_url;
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setError("Please enter your restaurant name.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      let finalLogoUrl: string | undefined = undefined;
      if (logoUri) {
        finalLogoUrl = await uploadToCloudinary(logoUri);
      }
      await saveProfile({
        name: name.trim(),
        tagline: tagline.trim() || undefined,
        ...(finalLogoUrl ? { logoUrl: finalLogoUrl } : {}),
      });
      router.replace("/dashboard");
    } catch (err: any) {
      setError(err?.message || "Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.topRow}>
          <Text style={s.badge}>RESTAURANT PROFILE</Text>
          <TouchableOpacity onPress={handleLogout} style={s.logoutBtn}>
            <Ionicons name="log-out-outline" size={16} color="#EF4444" />
            <Text style={s.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        <Text style={s.title}>Set Up Your Brand</Text>
        <Text style={s.sub}>Your name and logo appear at the top of every customer QR menu.</Text>

        {error ? (
          <View style={s.errBox}>
            <Ionicons name="alert-circle" size={16} color="#EF4444" />
            <Text style={s.errText}>{error}</Text>
          </View>
        ) : null}

        <TouchableOpacity onPress={pickLogo} style={s.logoPicker}>
          {logoUri ? (
            <Image source={{ uri: logoUri }} style={s.logoImg} />
          ) : (
            <View style={s.logoPlaceholder}>
              <Ionicons name="camera-outline" size={28} color="#F59E0B" />
              <Text style={s.logoLabel}>Upload Logo</Text>
            </View>
          )}
        </TouchableOpacity>

        <Text style={s.label}>Restaurant Name *</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="e.g. Karakoram Dine"
          placeholderTextColor="#71717A"
          style={s.input}
        />

        <Text style={s.label}>Tagline (Optional)</Text>
        <TextInput
          value={tagline}
          onChangeText={setTagline}
          placeholder="e.g. Authentic Hunza & Continental Cuisine"
          placeholderTextColor="#71717A"
          style={s.input}
        />

        <TouchableOpacity disabled={saving} onPress={handleSave} style={s.saveBtn}>
          {saving ? (
            <ActivityIndicator color="#0D0D0F" />
          ) : (
            <Text style={s.saveText}>Save & Open Dashboard →</Text>
          )}
        </TouchableOpacity>

        {existing ? (
          <TouchableOpacity onPress={() => router.replace("/dashboard")} style={s.skipBtn}>
            <Text style={s.skipText}>Back to Dashboard</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0D0D0F" },
  scroll: { padding: 24, maxWidth: 480, width: "100%", alignSelf: "center" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  badge: { color: "#F59E0B", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  logoutBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#18181B", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: "#27272A" },
  logoutText: { color: "#EF4444", fontSize: 12, fontWeight: "600" },
  title: { fontFamily: SERIF, color: "#FFF", fontSize: 32, fontWeight: "700", marginBottom: 8 },
  sub: { color: "#A1A1AA", fontSize: 14, lineHeight: 20, marginBottom: 24 },
  errBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(239,68,68,0.14)", borderWidth: 1, borderColor: "rgba(239,68,68,0.35)", padding: 12, borderRadius: 12, marginBottom: 16 },
  errText: { color: "#FCA5A5", fontSize: 13, flex: 1 },
  logoPicker: { alignSelf: "center", marginBottom: 24 },
  logoImg: { width: 110, height: 110, borderRadius: 55, borderWidth: 2, borderColor: "#F59E0B" },
  logoPlaceholder: { width: 110, height: 110, borderRadius: 55, backgroundColor: "#18181B", borderWidth: 1, borderColor: "#27272A", alignItems: "center", justifyContent: "center", gap: 6 },
  logoLabel: { color: "#A1A1AA", fontSize: 12, fontWeight: "600" },
  label: { color: "#E4E4E7", fontSize: 13, fontWeight: "600", marginBottom: 8 },
  input: { backgroundColor: "#18181B", borderWidth: 1, borderColor: "#27272A", borderRadius: 14, padding: 14, color: "#FFF", fontSize: 15, marginBottom: 18 },
  saveBtn: { backgroundColor: "#F59E0B", height: 54, borderRadius: 999, alignItems: "center", justifyContent: "center", marginTop: 6 },
  saveText: { color: "#0D0D0F", fontSize: 15, fontWeight: "700" },
  skipBtn: { alignItems: "center", marginTop: 16, padding: 8 },
  skipText: { color: "#A1A1AA", fontSize: 13, fontWeight: "600" },
});
