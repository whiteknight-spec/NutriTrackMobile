import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { THEME } from "../theme";
import { styles } from "../styles";
import { parseFoodInput } from "../aiFoodService";
import { insertMealLog } from "../services/mealService";
import { ErrorBanner } from "../components/ErrorBanner";

const QUICK_EXAMPLES = [
  "3 idlis with sambar",
  "200g chicken biryani",
  "2 boiled eggs and black coffee",
];

export function QuickLogView({ userId, onLogComplete }) {
  const [input, setInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lastLogged, setLastLogged] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const canSubmit = input.trim().length > 0 && !submitting;

  async function handleLog() {
    const trimmed = input.trim();
    if (!trimmed) return;

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const aiResult = await parseFoodInput(trimmed);
      await insertMealLog(userId, aiResult);
      setLastLogged(aiResult);
      setInput("");
      await onLogComplete();
    } catch (err) {
      setErrorMsg(err?.message || "Failed to analyze and log meal.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flexOne}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.titleLarge}>Quick Meal Logger</Text>
        <Text style={[styles.textMuted, { marginTop: 4, marginBottom: 16 }]}>
          Describe what you ate in Tamil, Tanglish, Hindi, or English.
        </Text>

        <ErrorBanner message={errorMsg} onDismiss={() => setErrorMsg(null)} />

        <View style={styles.chipRow}>
          {QUICK_EXAMPLES.map((sample) => (
            <TouchableOpacity
              key={sample}
              style={styles.chip}
              onPress={() => setInput(sample)}
              disabled={submitting}
            >
              <Text style={styles.chipText}>{sample}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TextInput
          style={[styles.inputField, { minHeight: 110, textAlignVertical: "top" }]}
          placeholder="e.g., 3 dosai with tomato chutney or 200g chicken biryani"
          placeholderTextColor={THEME.textSecondary}
          multiline
          value={input}
          onChangeText={setInput}
          editable={!submitting}
        />

        <TouchableOpacity
          style={[styles.primaryButton, !canSubmit && styles.primaryButtonDisabled]}
          onPress={handleLog}
          disabled={!canSubmit}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="flash" size={18} color="#FFFFFF" />
          )}
          <Text style={styles.primaryButtonText}>
            {submitting ? "Analyzing with AI..." : "Log to Journal"}
          </Text>
        </TouchableOpacity>

        {lastLogged && (
          <View style={[styles.card, { marginTop: 20, borderColor: THEME.accentGreen }]}>
            <Text style={{ color: THEME.accentGreen, fontWeight: "700", fontSize: 15 }}>
              Logged: {lastLogged.summary}
            </Text>
            <Text style={[styles.textMuted, { marginTop: 4 }]}>Slot: {lastLogged.meal_type}</Text>

            <View style={[styles.rowBetween, { marginTop: 12 }]}>
              <Text style={{ color: THEME.accentOrange, fontWeight: "700" }}>
                {Math.round(lastLogged.totals.calories)} kcal
              </Text>
              <Text style={{ color: THEME.accentBlue }}>
                P: {lastLogged.totals.protein}g
              </Text>
              <Text style={{ color: THEME.accentYellow }}>
                C: {lastLogged.totals.carbs}g
              </Text>
              <Text style={{ color: THEME.accentPink }}>
                F: {lastLogged.totals.fat}g
              </Text>
            </View>

            {Array.isArray(lastLogged.items) && lastLogged.items.length > 0 && (
              <View style={{ marginTop: 14, borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: 10 }}>
                <Text style={styles.inputLabel}>ITEM BREAKDOWN</Text>
                {lastLogged.items.map((item, idx) => (
                  <View key={`${item.name}-${idx}`} style={[styles.rowBetween, { marginBottom: 6 }]}>
                    <Text style={{ color: THEME.textPrimary, fontSize: 13, flex: 1 }}>
                      {item.name} ({item.portion})
                    </Text>
                    <Text style={{ color: THEME.textSecondary, fontSize: 13 }}>
                      {Math.round(item.calories)} kcal
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
