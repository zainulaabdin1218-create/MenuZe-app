import { useAuth } from "@clerk/expo";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";

export default function SSOCallbackScreen() {
  const { isSignedIn, isLoaded } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace("/setup-profile");
    }
  }, [isLoaded, isSignedIn, router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isSignedIn) router.replace("/");
    }, 4000);
    return () => clearTimeout(timer);
  }, [isSignedIn, router]);

  return (
    <View style={{ flex: 1, backgroundColor: "#0D0D0F", alignItems: "center", justifyContent: "center", gap: 12 }}>
      <ActivityIndicator size="large" color="#F59E0B" />
      <Text style={{ color: "#A1A1AA", fontSize: 13 }}>Completing sign-in...</Text>
    </View>
  );
}
