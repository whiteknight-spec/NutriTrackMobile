import React, { useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { THEME } from "../theme";
import { styles } from "../styles";
import { ErrorBanner } from "../components/ErrorBanner";

export function AuthView({ onLogin, externalError }) {
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState(null);

  async function handlePress() {
    setLocalError(null);
    setSubmitting(true);
    try {
      await onLogin();
    } catch (err) {
      setLocalError(err?.message || "Failed to start Google sign-in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={[styles.contentPadding, styles.authContainer]}>
      <View style={styles.authHeader}>
        <View style={styles.logoBadge}>
          <Ionicons name="nutrition-outline" size={42} color={THEME.accentGreen} />
        </View>
        <Text style={styles.titleLarge}>NutriTrack</Text>
        <Text style={[styles.textMuted, { marginTop: 6, textAlign: "center" }]}>
          Precision Nutrition & Fueling Intelligence
        </Text>
      </View>

      <View>
        <ErrorBanner
          message={localError || externalError}
          onDismiss={localError ? () => setLocalError(null) : undefined}
        />

        <TouchableOpacity
          style={[styles.primaryButton, submitting && styles.primaryButtonDisabled]}
          onPress={handlePress}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel="Continue with Google"
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="logo-google" size={18} color="#FFFFFF" />
          )}
          <Text style={styles.primaryButtonText}>
            {submitting ? "Connecting..." : "Continue with Google"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
