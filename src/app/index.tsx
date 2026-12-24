import { useAuth, useSSO } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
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
  const { isSignedIn, isLoaded } = useAuth();
  const { startSSOFlow } = useSSO();
  const router = useRouter();

  const [loadingProvider, setLoadingProvider] = useState<"google" | "apple" | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace("/setup-profile");
    }
  }, [isLoaded, isSignedIn, router]);
  const handleSSOLogin = async (provider: "google" | "apple") => {
    setAuthError(null);
    setLoadingProvider(provider);
    try {
      const strategy = provider === "google" ? "oauth_google" : "oauth_apple";
      const { createdSessionId, setActive, signUp, signIn } = await startSSOFlow({
        strategy,
        ...(Platform.OS !== "web" ? { redirectUrl: AuthSession.makeRedirectUri({ path: "sso-callback" }) } : {}),
      });

      const sessionId = createdSessionId || signUp?.createdSessionId || signIn?.createdSessionId;
      if (sessionId && setActive) {
        await setActive({ session: sessionId });
        router.replace("/setup-profile");
      } else {
        setAuthError(`Sign-in incomplete (${signUp?.status || signIn?.status || "no session"}).`);
      }
    } catch (err: any) {
      setAuthError(err?.errors?.[0]?.message || err?.message || "Authentication failed.");
    } finally {
      setLoadingProvider(null);
    }
  };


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
            disabled={loadingProvider !== null}
            onPress={() => handleSSOLogin("google")}
            style={styles.googleBtn}
          >
            {loadingProvider === "google" ? (
              <ActivityIndicator color="#0D0D0F" />
            ) : (
              <>
                <Ionicons name="logo-google" size={19} color="#0D0D0F" />
                <Text style={styles.googleBtnText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.88}
            disabled={loadingProvider !== null}
            onPress={() => handleSSOLogin("apple")}
            style={styles.appleBtn}
          >
            {loadingProvider === "apple" ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="logo-apple" size={20} color="#FFFFFF" />
                <Text style={styles.appleBtnText}>Continue with Apple</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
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
  googleBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "#FFFFFF", height: 54, borderRadius: 999, marginBottom: 12 },
  googleBtnText: { color: "#0D0D0F", fontSize: 15, fontWeight: "700" },
  appleBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "#18181B", height: 54, borderRadius: 999, borderWidth: 1, borderColor: "#27272A" },
  appleBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
});
