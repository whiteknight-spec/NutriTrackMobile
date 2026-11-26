import React, { useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { THEME } from "../theme";
import { styles } from "../styles";
import { ErrorBanner } from "../components/ErrorBanner";

function formatGoalText(goal) {
  if (goal === "fat_loss") return "Fat Loss";
  if (goal === "muscle_gain") return "Muscle Gain";
  return "Maintenance";
}

export function ProfileView({ user, onEditMetrics, onLogout }) {
  const [imageError, setImageError] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const showAvatar = Boolean(user?.avatar) && !imageError;

  async function handleLogoutPress() {
    setErrorMsg(null);
    setSigningOut(true);
    try {
      await onLogout();
    } catch (err) {
      setErrorMsg(err?.message || "Failed to sign out.");
      setSigningOut(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <ErrorBanner message={errorMsg} onDismiss={() => setErrorMsg(null)} />

      <View style={[styles.card, styles.centerContainer, { marginBottom: 16, paddingVertical: 26 }]}>
        <View style={styles.avatarLarge}>
          {showAvatar ? (
            <Image
              source={{ uri: user.avatar }}
              style={{ width: 80, height: 80 }}
              onError={() => setImageError(true)}
            />
          ) : (
            <Text style={{ fontSize: 32, color: THEME.textPrimary, fontWeight: "800" }}>
              {user?.name?.[0]?.toUpperCase() || "U"}
            </Text>
          )}
        </View>
        <Text style={[styles.titleLarge, { marginTop: 12 }]}>{user?.name}</Text>
        <Text style={[styles.textMuted, { marginTop: 4 }]}>{user?.email}</Text>
      </View>

      <View style={[styles.card, { marginBottom: 16 }]}>
        <Text style={styles.inputLabel}>BODY METRICS & TARGETS</Text>
        <View style={[styles.rowBetween, { marginBottom: 8 }]}>
          <Text style={styles.textMuted}>Body Stats</Text>
          <Text style={{ color: THEME.textPrimary, fontWeight: "600" }}>
            {user?.weight || "-"} kg • {user?.height || "-"} cm • {user?.age || "-"} yrs
          </Text>
        </View>
        <View style={[styles.rowBetween, { marginBottom: 8 }]}>
          <Text style={styles.textMuted}>Goal & Gender</Text>
          <Text style={{ color: THEME.textPrimary, fontWeight: "600" }}>
            {formatGoalText(user?.goal)} • {user?.gender === "female" ? "Female" : "Male"}
          </Text>
        </View>
        <View style={styles.rowBetween}>
          <Text style={styles.textMuted}>Daily Targets</Text>
          <Text style={{ color: THEME.accentBlue, fontWeight: "700" }}>
            {user?.targetCals} kcal • {user?.targetProtein}P / {user?.targetCarbs}C / {user?.targetFat}F
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <TouchableOpacity style={styles.actionRow} onPress={onEditMetrics}>
          <Text style={styles.actionText}>Edit Body Metrics & Goals</Text>
          <Ionicons name="chevron-forward" size={18} color={THEME.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionRow, { borderBottomWidth: 0 }]}
          onPress={handleLogoutPress}
          disabled={signingOut}
        >
          <Text style={[styles.actionText, { color: THEME.danger }]}>
            {signingOut ? "Signing Out..." : "Sign Out"}
          </Text>
          {signingOut ? (
            <ActivityIndicator size="small" color={THEME.danger} />
          ) : (
            <Ionicons name="log-out-outline" size={18} color={THEME.danger} />
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
