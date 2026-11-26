import React, { useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, RefreshControl } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { THEME, MACRO_CONFIG } from "../theme";
import { styles } from "../styles";
import { ProgressRing } from "../components/ProgressRing";
import { ErrorBanner } from "../components/ErrorBanner";

function formatGoalBadge(goal) {
  if (goal === "fat_loss") return "FAT LOSS";
  if (goal === "muscle_gain") return "MUSCLE GAIN";
  return "MAINTENANCE";
}

function formatMealTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function DashboardView({
  user,
  totals,
  todayMeals,
  waterGlasses,
  onChangeWater,
  onDeleteMeal,
  onRefresh,
  onGoToLog,
  errorMsg,
  onDismissError,
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const targetCals = user?.targetCals || 2400;
  const remainingCals = Math.round(targetCals - (totals.calories || 0));
  const waterLiters = waterGlasses * 0.25;
  const waterTarget = user?.waterTarget || 3.0;
  const waterProgress = Math.min((waterLiters / waterTarget) * 100, 100);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  async function handleConfirmDelete(mealId) {
    setDeletingId(mealId);
    try {
      await onDeleteMeal(mealId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={THEME.accentBlue}
        />
      }
    >
      <View style={styles.rowBetween}>
        <View>
          <Text style={styles.textMuted}>TODAY</Text>
          <Text style={styles.titleLarge}>Dashboard</Text>
        </View>
        <View style={styles.rowCenter}>
          <Text style={styles.badgeText}>{formatGoalBadge(user?.goal)}</Text>
          <TouchableOpacity
            onPress={handleRefresh}
            style={styles.smallActionBtn}
            accessibilityLabel="Refresh dashboard"
          >
            <Ionicons name="refresh" size={16} color={THEME.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ marginTop: 14 }}>
        <ErrorBanner message={errorMsg} onDismiss={onDismissError} />
      </View>

      <View style={[styles.card, styles.centerContainer, { marginTop: 6, marginBottom: 16 }]}>
        <ProgressRing
          value={totals.calories}
          target={targetCals}
          color={remainingCals >= 0 ? THEME.accentOrange : THEME.danger}
        />
        <Text style={[styles.textMuted, { marginTop: 12 }]}>
          {remainingCals >= 0
            ? `${remainingCals} kcal remaining today`
            : `${Math.abs(remainingCals)} kcal over target`}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={[styles.inputLabel, { marginBottom: 12 }]}>TARGET MACROS</Text>
        {MACRO_CONFIG.slice(1).map((macro) => {
          const val = totals[macro.key] || 0;
          const target = user?.[macro.targetKey] || 100;
          const progress = Math.min((val / target) * 100, 100);

          return (
            <View key={macro.key} style={{ marginBottom: 14 }}>
              <View style={styles.rowBetween}>
                <Text style={{ color: THEME.textPrimary, fontWeight: "600" }}>{macro.label}</Text>
                <Text style={{ color: THEME.textSecondary, fontSize: 13 }}>
                  {Math.round(val)} / {target} {macro.unit}
                </Text>
              </View>
              <View style={styles.progressBarTrack}>
                <View
                  style={[
                    styles.progressBarFill,
                    { width: `${progress}%`, backgroundColor: macro.color },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>

      <View style={[styles.card, { marginTop: 16 }]}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.sectionTitle}>Hydration</Text>
            <Text style={[styles.textMuted, { marginTop: 2 }]}>
              {waterLiters.toFixed(2)}L / {waterTarget.toFixed(1)}L logged
            </Text>
          </View>
          <View style={styles.counterRow}>
            <TouchableOpacity
              style={styles.counterBtn}
              onPress={() => onChangeWater(Math.max(0, waterGlasses - 1))}
              accessibilityLabel="Decrease water glasses"
            >
              <Text style={styles.counterBtnText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.counterValue}>{waterGlasses}</Text>
            <TouchableOpacity
              style={styles.counterBtn}
              onPress={() => onChangeWater(waterGlasses + 1)}
              accessibilityLabel="Increase water glasses"
            >
              <Text style={styles.counterBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={[styles.progressBarTrack, { marginTop: 12 }]}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${waterProgress}%`, backgroundColor: THEME.accentBlue },
            ]}
          />
        </View>
      </View>

      <View style={[styles.card, { marginTop: 16 }]}>
        <View style={styles.rowBetween}>
          <Text style={styles.inputLabel}>TODAY'S MEALS ({todayMeals.length})</Text>
          <TouchableOpacity onPress={onGoToLog}>
            <Text style={{ color: THEME.accentBlue, fontSize: 12, fontWeight: "700" }}>
              + Add Meal
            </Text>
          </TouchableOpacity>
        </View>

        {todayMeals.length === 0 ? (
          <View style={{ paddingVertical: 14 }}>
            <Text style={styles.textMuted}>
              No meals logged today yet. Tap Quick Log to analyze a meal.
            </Text>
          </View>
        ) : (
          todayMeals.map((meal) => {
            const isConfirming = confirmDeleteId === meal.id;
            const isDeleting = deletingId === meal.id;

            return (
              <View key={meal.id} style={styles.mealCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.mealSlotBadge}>
                    {meal.meal_type || "Meal"}
                    {meal.created_at ? ` • ${formatMealTime(meal.created_at)}` : ""}
                  </Text>
                  <View style={styles.deleteActionRow}>
                    {isConfirming ? (
                      <>
                        <TouchableOpacity
                          style={[styles.smallActionBtn, { borderColor: THEME.danger }]}
                          onPress={() => handleConfirmDelete(meal.id)}
                          disabled={isDeleting}
                        >
                          <Text style={{ color: THEME.danger, fontSize: 11, fontWeight: "700" }}>
                            {isDeleting ? "Removing..." : "Delete"}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.smallActionBtn}
                          onPress={() => setConfirmDeleteId(null)}
                          disabled={isDeleting}
                        >
                          <Text style={{ color: THEME.textSecondary, fontSize: 11 }}>Cancel</Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                      <TouchableOpacity
                        onPress={() => setConfirmDeleteId(meal.id)}
                        hitSlop={8}
                        accessibilityLabel={`Delete ${meal.food_name}`}
                      >
                        <Ionicons name="trash-outline" size={16} color={THEME.textSecondary} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <Text style={{ color: THEME.textPrimary, fontWeight: "700", fontSize: 15, marginTop: 4 }}>
                  {meal.food_name}
                </Text>

                {Array.isArray(meal.items) && meal.items.length > 0 && (
                  <Text style={[styles.textSmallMuted, { marginTop: 4 }]}>
                    {meal.items.map((item) => `${item.name} (${item.portion})`).join(" • ")}
                  </Text>
                )}

                <View style={[styles.rowBetween, { marginTop: 8 }]}>
                  <Text style={{ color: THEME.accentOrange, fontWeight: "700", fontSize: 13 }}>
                    {meal.calories} kcal
                  </Text>
                  <Text style={{ color: THEME.accentBlue, fontSize: 12 }}>P: {meal.protein}g</Text>
                  <Text style={{ color: THEME.accentYellow, fontSize: 12 }}>C: {meal.carbs}g</Text>
                  <Text style={{ color: THEME.accentPink, fontSize: 12 }}>F: {meal.fat}g</Text>
                  <Text style={{ color: THEME.accentGreen, fontSize: 12 }}>Fi: {meal.fiber}g</Text>
                </View>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}
