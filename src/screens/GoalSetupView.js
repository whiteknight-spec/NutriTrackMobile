import React, { useState, useMemo } from "react";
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
import { THEME, GENDER_OPTIONS, GOAL_OPTIONS } from "../theme";
import { styles } from "../styles";
import { calculateTargets, validateProfileMetrics } from "../utils/nutrition";
import { ErrorBanner } from "../components/ErrorBanner";

export function GoalSetupView({ user, canCancel, onCancel, onSave }) {
  const [form, setForm] = useState({
    weight: user?.weight != null ? String(user.weight) : "70",
    height: user?.height != null ? String(user.height) : "175",
    age: user?.age != null ? String(user.age) : "24",
    gender: user?.gender || "male",
    goal: user?.goal || "maintenance",
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const validation = useMemo(() => validateProfileMetrics(form), [form]);
  const targets = useMemo(() => calculateTargets(form), [form]);

  async function submit() {
    if (!validation.valid) {
      setErrorMsg(validation.errors[0]);
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    try {
      await onSave(form);
    } catch (err) {
      setErrorMsg(err?.message || "Failed to save metrics. Please try again.");
    } finally {
      setSaving(false);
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
        <Text style={styles.titleLarge}>Your Baseline Metrics</Text>
        <Text style={[styles.textMuted, { marginTop: 4, marginBottom: 20 }]}>
          These calculate your metabolic rate and daily nutrition targets.
        </Text>

        <ErrorBanner message={errorMsg} onDismiss={() => setErrorMsg(null)} />

        <View style={styles.card}>
          <Text style={styles.inputLabel}>GENDER</Text>
          <View style={styles.segmentRow}>
            {GENDER_OPTIONS.map((opt) => {
              const active = form.gender === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.segmentButton, active && styles.segmentButtonActive]}
                  onPress={() => setForm((prev) => ({ ...prev, gender: opt.value }))}
                  accessibilityRole="button"
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.inputLabel}>GOAL</Text>
          <View style={styles.segmentRow}>
            {GOAL_OPTIONS.map((opt) => {
              const active = form.goal === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.segmentButton, active && styles.segmentButtonActive]}
                  onPress={() => setForm((prev) => ({ ...prev, goal: opt.value }))}
                  accessibilityRole="button"
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {opt.label}
                  </Text>
                  <Text style={styles.segmentSubText}>{opt.deltaLabel}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.inputLabel}>WEIGHT (KG)</Text>
          <TextInput
            style={styles.inputField}
            value={form.weight}
            keyboardType="decimal-pad"
            placeholder="70"
            placeholderTextColor={THEME.textSecondary}
            onChangeText={(val) => setForm((prev) => ({ ...prev, weight: val }))}
          />

          <Text style={styles.inputLabel}>HEIGHT (CM)</Text>
          <TextInput
            style={styles.inputField}
            value={form.height}
            keyboardType="decimal-pad"
            placeholder="175"
            placeholderTextColor={THEME.textSecondary}
            onChangeText={(val) => setForm((prev) => ({ ...prev, height: val }))}
          />

          <Text style={styles.inputLabel}>AGE</Text>
          <TextInput
            style={[styles.inputField, { marginBottom: 0 }]}
            value={form.age}
            keyboardType="number-pad"
            placeholder="24"
            placeholderTextColor={THEME.textSecondary}
            onChangeText={(val) => setForm((prev) => ({ ...prev, age: val }))}
          />
        </View>

        <View style={[styles.card, { marginTop: 16 }]}>
          <Text style={styles.inputLabel}>CALCULATED DAILY TARGET</Text>
          <Text style={[styles.titleLarge, { color: THEME.accentBlue }]}>
            {targets.targetCals} kcal
          </Text>
          <Text style={[styles.textMuted, { marginTop: 6 }]}>
            P: {targets.targetProtein}g • C: {targets.targetCarbs}g • F: {targets.targetFat}g • Water: {targets.waterTarget}L
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.primaryButton,
            { marginTop: 20 },
            (saving || !validation.valid) && styles.primaryButtonDisabled,
          ]}
          onPress={submit}
          disabled={saving}
        >
          {saving && <ActivityIndicator size="small" color="#FFFFFF" />}
          <Text style={styles.primaryButtonText}>
            {saving ? "Saving..." : "Confirm Targets"}
          </Text>
        </TouchableOpacity>

        {canCancel && (
          <TouchableOpacity
            style={[styles.secondaryButton, { marginTop: 12 }]}
            onPress={onCancel}
            disabled={saving}
          >
            <Text style={styles.secondaryButtonText}>Cancel</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
