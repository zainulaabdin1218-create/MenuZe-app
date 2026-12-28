import { useAuthActions } from "@convex-dev/auth/react";
import { Ionicons } from "@expo/vector-icons";
import { useConvexAuth } from "convex/react";
import * as AuthSession from "expo-auth-session";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ImageBackground,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

WebBrowser.maybeCompleteAuthSession();

const SERIF_FONT = Platform.select({
  ios: "Georgia",
  android: "serif",
  web: "Georgia, 'Times New Roman', serif",
});

export default function MenuZeLoginScreen() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signIn } = useAuthActions();
  const router = useRouter();

  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [exchangingCode, setExchangingCode] = useState(() => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      return new URL(window.location.href).searchParams.has("code");
    }
    return false;
  });

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace("/setup-profile");
    }
  }, [isLoading, isAuthenticated, router]);

  useEffect(() => {
    if (!exchangingCode) return;
    const t = setTimeout(() => {
      setExchangingCode(false);
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }, 8000);
    return () => clearTimeout(t);
  }, [exchangingCode]);

  const handleGoogleLogin = async () => {
    if (submitting) return;
    setAuthError(null);
    setSubmitting(true);
    try {
      const redirectTo =
        Platform.OS === "web" && typeof window !== "undefined"
          ? window.location.origin
          : AuthSession.makeRedirectUri();

      const { redirect } = await signIn("google", { redirectTo });
      if (redirect) {
        if (Platform.OS === "web") {
          window.location.href = redirect.toString();
          return;
        }
        const result = await WebBrowser.openAuthSessionAsync(redirect.toString(), redirectTo);
        if (result.type === "success" && result.url) {
          const code = new URL(result.url).searchParams.get("code");
          if (code) {
            setExchangingCode(true);
            await signIn("google", { code });
          }
        }
      }
    } catch (err: any) {
      setAuthError(err?.message || "Google sign-in failed. Please tap again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (exchangingCode || isAuthenticated) {
    return (
      <View style={styles.redirectScreen}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator size="large" color="#F59E0B" />
        <Text style={styles.redirectText}>Signing you in...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ImageBackground
        source={require("../../assets/images/login-bg.png")}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      >
        <LinearGradient
          colors={["rgba(13,13,15,0.25)", "rgba(13,13,15,0.82)", "#0D0D0F"]}
          locations={[0, 0.55, 0.92]}
          style={StyleSheet.absoluteFill}
        />
      </ImageBackground>

      <SafeAreaView style={styles.safe}>
        <View style={styles.topBadge}>
          <View style={styles.dot} />
          <Text style={styles.badgeText}>MenuZe Digital Dining</Text>
        </View>

        <View style={styles.bottomCard}>
          <Text style={styles.title}>Welcome to{"\n"}MenuZe.</Text>
          <Text style={styles.subtitle}>
            Smart QR menus, instant table alerts, and real-time kitchen ordering for modern restaurants.
          </Text>

          {authError ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color="#EF4444" />
              <Text style={styles.errorText}>{authError}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            activeOpacity={0.88}
            disabled={submitting}
            onPress={handleGoogleLogin}
            style={[styles.googleBtn, submitting && { opacity: 0.8 }]}
          >
            {submitting ? (
              <>
                <ActivityIndicator color="#0D0D0F" />
                <Text style={styles.googleBtnText}>Connecting to Google...</Text>
              </>
            ) : (
              <>
                <Ionicons name="logo-google" size={19} color="#0D0D0F" />
                <Text style={styles.googleBtnText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  redirectScreen: { flex: 1, backgroundColor: "#0D0D0F", alignItems: "center", justifyContent: "center", gap: 14 },
  redirectText: { color: "#E4E4E7", fontSize: 15, fontWeight: "600" },
  container: { flex: 1, backgroundColor: "#0D0D0F" },
  safe: { flex: 1, justifyContent: "space-between", padding: 24, maxWidth: 480, width: "100%", alignSelf: "center" },
  topBadge: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", backgroundColor: "rgba(24,24,27,0.85)", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#F59E0B" },
  badgeText: { color: "#E4E4E7", fontSize: 12, fontWeight: "600" },
  bottomCard: { paddingBottom: 12 },
  title: { fontFamily: SERIF_FONT, color: "#FFFFFF", fontSize: 40, fontWeight: "700", lineHeight: 46, marginBottom: 12 },
  subtitle: { color: "#A1A1AA", fontSize: 15, lineHeight: 22, marginBottom: 24 },
  errorBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(239,68,68,0.14)", borderWidth: 1, borderColor: "rgba(239,68,68,0.35)", padding: 12, borderRadius: 14, marginBottom: 14 },
  errorText: { color: "#FCA5A5", fontSize: 13, flex: 1 },
  googleBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "#FFFFFF", height: 54, borderRadius: 999 },
  googleBtnText: { color: "#0D0D0F", fontSize: 15, fontWeight: "700" },
});
