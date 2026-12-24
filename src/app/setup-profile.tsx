import { useAuth, useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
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
import { Id } from "../../convex/_generated/dataModel";

const SERIF_FONT = Platform.select({
  ios: "Georgia",
  android: "serif",
  web: "Georgia, 'Times New Roman', serif",
});

export default function SetupProfileScreen() {
  const { user } = useUser();
  const { signOut } = useAuth();
  const router = useRouter();

  const existingRestaurant = useQuery(api.menu.getMyRestaurant);
  const generateUploadUrl = useMutation(api.menu.generateUploadUrl);
  const upsertRestaurant = useMutation(api.menu.upsertRestaurant);

  const [restaurantName, setRestaurantName] = useState("");
  const [logoUri, setLogoUri] = useState<string | null>(null);
  const [hasPickedNewLogo, setHasPickedNewLogo] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (existingRestaurant) {
      setRestaurantName(existingRestaurant.name);
      if (existingRestaurant.logoUrl && !hasPickedNewLogo) {
        setLogoUri(existingRestaurant.logoUrl);
      }
    }
  }, [existingRestaurant, hasPickedNewLogo]);

  const handlePickImage = async () => {
    setErrorMessage(null);
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please allow photo library access to upload your restaurant logo."
        );
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: Array(1, 1) as [number, number],
      quality: 0.8,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setLogoUri(result.assets[0].uri);
      setHasPickedNewLogo(true);
    }
  };

  const handleSaveAndContinue = async () => {
    const trimmedName = restaurantName.trim();
    if (!trimmedName) {
      setErrorMessage("Please enter your restaurant name to continue.");
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);

    try {
      let uploadedStorageId: Id<"_storage"> | undefined = undefined;

      if (logoUri && hasPickedNewLogo) {
        const postUrl = await generateUploadUrl();
        const fileResponse = await fetch(logoUri);
        const blob = await fileResponse.blob();

        const uploadResponse = await fetch(postUrl, {
          method: "POST",
          headers: { "Content-Type": blob.type || "image/jpeg" },
          body: blob,
        });

        const { storageId } = await uploadResponse.json();
        uploadedStorageId = storageId;
      }

      await upsertRestaurant({
        name: trimmedName,
        logoStorageId: uploadedStorageId,
      });

      router.replace("/dashboard");
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Something went wrong while saving to Convex. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace("/");
  };

  const userEmail =
    user?.primaryEmailAddress?.emailAddress || "Authenticated Owner";

  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient
        colors={["#0D0D0F", "#141418", "#0A0A0C"]}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topBar}>
            <View style={styles.brandBadge}>
              <Ionicons name="restaurant" size={14} color="#F59E0B" />
              <Text style={styles.brandBadgeText}>MenuZe Setup</Text>
            </View>
            <TouchableOpacity
              onPress={handleSignOut}
              style={styles.signOutButton}
              activeOpacity={0.75}
            >
              <Ionicons name="log-out-outline" size={16} color="#A1A1AA" />
              <Text style={styles.signOutText}>Sign out</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.headerSection}>
            <Text style={styles.title}>Create your restaurant profile.</Text>
            <Text style={styles.subtitle}>
              Signed in as{" "}
              <Text style={styles.emailHighlight}>{userEmail}</Text>. Add your
              brand identity to launch your digital menu.
            </Text>
          </View>

          <View style={styles.avatarSection}>
            <TouchableOpacity
              onPress={handlePickImage}
              style={styles.avatarWrapper}
              activeOpacity={0.85}
            >
              {logoUri ? (
                <Image source={{ uri: logoUri }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons
                    name="storefront-outline"
                    size={34}
                    color="#71717A"
                  />
                  <Text style={styles.uploadLabel}>Upload Logo</Text>
                </View>
              )}
              <View style={styles.cameraBadge}>
                <Ionicons name="camera" size={15} color="#0D0D0F" />
              </View>
            </TouchableOpacity>
            <Text style={styles.avatarHint}>
              Square PNG or JPG recommended (1:1 ratio)
            </Text>
          </View>

          <View style={styles.formSection}>
            <Text style={styles.inputLabel}>Restaurant Name</Text>
            <View
              style={[
                styles.inputContainer,
                errorMessage ? styles.inputContainerError : null,
              ]}
            >
              <Ionicons
                name="business-outline"
                size={20}
                color="#71717A"
                style={styles.inputIcon}
              />
              <TextInput
                value={restaurantName}
                onChangeText={(text) => {
                  setRestaurantName(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="e.g. Saffron & Smoke Kitchen"
                placeholderTextColor="#52525B"
                style={styles.textInput}
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={handleSaveAndContinue}
              />
              {restaurantName.length > 0 && (
                <TouchableOpacity
                  onPress={() => setRestaurantName("")}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="close-circle" size={18} color="#52525B" />
                </TouchableOpacity>
              )}
            </View>
            {errorMessage && (
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle" size={15} color="#EF4444" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}
          </View>

          <View style={styles.footerSection}>
            <TouchableOpacity
              onPress={handleSaveAndContinue}
              disabled={isSaving}
              activeOpacity={0.88}
              style={[
                styles.primaryButton,
                isSaving && styles.primaryButtonDisabled,
              ]}
            >
              {isSaving ? (
                <ActivityIndicator color="#0D0D0F" />
              ) : (
                <>
                  <Text style={styles.primaryButtonText}>
                    Save & Continue to Dashboard
                  </Text>
                  <Ionicons name="arrow-forward" size={18} color="#0D0D0F" />
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#0D0D0F" },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 36, maxWidth: 480, width: "100%", alignSelf: "center", justifyContent: "space-between" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28 },
  brandBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(245, 158, 11, 0.12)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: "rgba(245, 158, 11, 0.25)" },
  brandBadgeText: { color: "#F59E0B", fontSize: 12, fontWeight: "600", letterSpacing: 0.3 },
  signOutButton: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: "rgba(255, 255, 255, 0.05)" },
  signOutText: { color: "#A1A1AA", fontSize: 13, fontWeight: "500" },
  headerSection: { marginBottom: 28 },
  title: { fontFamily: SERIF_FONT, fontSize: 32, fontWeight: "700", color: "#FFFFFF", letterSpacing: -0.4, lineHeight: 38, marginBottom: 10 },
  subtitle: { fontSize: 15, color: "#A1A1AA", lineHeight: 22 },
  emailHighlight: { color: "#E4E4E7", fontWeight: "500" },
  avatarSection: { alignItems: "center", marginBottom: 32 },
  avatarWrapper: { width: 124, height: 124, borderRadius: 62, backgroundColor: "#18181B", borderWidth: 1.5, borderColor: "#27272A", justifyContent: "center", alignItems: "center", position: "relative" },
  avatarImage: { width: "100%", height: "100%", borderRadius: 62 },
  avatarPlaceholder: { alignItems: "center", justifyContent: "center", gap: 6 },
  uploadLabel: { color: "#A1A1AA", fontSize: 12, fontWeight: "600" },
  cameraBadge: { position: "absolute", bottom: 2, right: 2, width: 34, height: 34, borderRadius: 17, backgroundColor: "#FFFFFF", justifyContent: "center", alignItems: "center", borderWidth: 3, borderColor: "#0D0D0F" },
  avatarHint: { color: "#71717A", fontSize: 12, marginTop: 12 },
  formSection: { marginBottom: 32 },
  inputLabel: { color: "#E4E4E7", fontSize: 14, fontWeight: "600", marginBottom: 8, marginLeft: 2 },
  inputContainer: { flexDirection: "row", alignItems: "center", backgroundColor: "#18181B", borderWidth: 1, borderColor: "#27272A", borderRadius: 16, paddingHorizontal: 16, height: 56 },
  inputContainerError: { borderColor: "#EF4444" },
  inputIcon: { marginRight: 12 },
  textInput: { flex: 1, color: "#FFFFFF", fontSize: 16, height: "100%", ...Platform.select({ web: { outlineStyle: "none" } as any }) },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8, marginLeft: 4 },
  errorText: { color: "#EF4444", fontSize: 13, fontWeight: "500" },
  footerSection: { marginTop: "auto" },
  primaryButton: { height: 56, borderRadius: 999, backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  primaryButtonDisabled: { opacity: 0.7 },
  primaryButtonText: { color: "#0D0D0F", fontSize: 16, fontWeight: "700", letterSpacing: -0.2 },
});
