import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { THEME } from "../theme";
import { styles } from "../styles";

export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;

  return (
    <View style={styles.errorBanner} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={20} color={THEME.danger} />
      <Text style={styles.errorText}>{message}</Text>
      {onDismiss && (
        <TouchableOpacity onPress={onDismiss} hitSlop={8} accessibilityLabel="Dismiss error">
          <Ionicons name="close" size={18} color={THEME.textSecondary} />
        </TouchableOpacity>
      )}
    </View>
  );
}
