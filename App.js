import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { THEME } from "./src/theme";
import { styles } from "./src/styles";
import { supabase, isSupabaseConfigured, supabaseConfigError } from "./src/supabaseClient";
import { summarizeMeals } from "./src/utils/nutrition";
import { signInWithGoogle, signOutUser } from "./src/services/authService";
import { fetchUserProfileModel, saveUserProfileMetrics } from "./src/services/profileService";
import { fetchTodayMeals, deleteMealLog } from "./src/services/mealService";
import { loadTodayHydration, saveTodayHydration } from "./src/services/hydrationService";
import { AuthView } from "./src/screens/AuthView";
import { GoalSetupView } from "./src/screens/GoalSetupView";
import { DashboardView } from "./src/screens/DashboardView";
import { QuickLogView } from "./src/screens/QuickLogView";
import { ProfileView } from "./src/screens/ProfileView";

const TABS = [
  { id: "dashboard", label: "Overview", icon: "stats-chart" },
  { id: "log", label: "Quick Log", icon: "flash" },
  { id: "profile", label: "Profile", icon: "person" },
];

function NutriTrackShell() {
  const insets = useSafeAreaInsets();
  const [screen, setScreen] = useState("auth");
  const [activeTab, setActiveTab] = useState("dashboard");
  const [authUser, setAuthUser] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [todayMeals, setTodayMeals] = useState([]);
  const [waterGlasses, setWaterGlasses] = useState(0);
  const [authError, setAuthError] = useState(supabaseConfigError);
  const [dashboardError, setDashboardError] = useState(null);

  const activeSyncUserIdRef = useRef(null);
  const syncedUserIdRef = useRef(null);
  const waterRequestSeqRef = useRef(0);

  const loadDailyData = useCallback(async (userId) => {
    const [mealsResult, waterResult] = await Promise.allSettled([
      fetchTodayMeals(userId),
      loadTodayHydration(userId),
    ]);

    if (mealsResult.status === "fulfilled") {
      setTodayMeals(mealsResult.value);
    } else {
      setDashboardError(mealsResult.reason?.message || "Failed to load today's meals.");
    }

    if (waterResult.status === "fulfilled") {
      setWaterGlasses(waterResult.value);
    } else {
      setDashboardError((prev) => prev || waterResult.reason?.message || "Failed to load hydration.");
    }
  }, []);

  const syncUserSession = useCallback(
    async (sessionUser) => {
      if (!sessionUser) {
        syncedUserIdRef.current = null;
        setAuthUser(null);
        setUser(null);
        setTodayMeals([]);
        setWaterGlasses(0);
        setScreen("auth");
        setLoading(false);
        return;
      }

      if (activeSyncUserIdRef.current === sessionUser.id) {
        return;
      }
      activeSyncUserIdRef.current = sessionUser.id;

      try {
        setAuthError(null);
        setDashboardError(null);
        setAuthUser(sessionUser);

        const userModel = await fetchUserProfileModel(sessionUser);
        syncedUserIdRef.current = sessionUser.id;
        setUser(userModel);

        if (!userModel.weight || !userModel.height || !userModel.age) {
          setScreen("setup");
        } else {
          setScreen("main");
          await loadDailyData(sessionUser.id);
        }
      } catch (err) {
        setAuthError(err?.message || "Failed to load user profile.");
        setScreen("auth");
      } finally {
        activeSyncUserIdRef.current = null;
        setLoading(false);
      }
    },
    [loadDailyData]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    async function initAuth() {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        if (!isMounted) return;
        if (error) {
          setAuthError(error.message);
          setScreen("auth");
          setLoading(false);
          return;
        }

        await syncUserSession(session?.user ?? null);
      } catch (err) {
        if (!isMounted) return;
        setAuthError(err?.message || "Unable to restore session.");
        setScreen("auth");
        setLoading(false);
      }
    }

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!isMounted) return;
      if (event === "SIGNED_OUT") {
        await syncUserSession(null);
        return;
      }
      if (!session?.user) return;

      if (
        (event === "TOKEN_REFRESHED" || event === "USER_UPDATED" || event === "SIGNED_IN") &&
        syncedUserIdRef.current === session.user.id
      ) {
        // Keep current screen/form edits intact on background token refreshes.
        setAuthUser(session.user);
        return;
      }

      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        await syncUserSession(session.user);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [syncUserSession]);

  const totals = useMemo(() => summarizeMeals(todayMeals), [todayMeals]);

  async function handleSaveMetrics(formValues) {
    if (!authUser) {
      throw new Error("Session expired. Please sign in again.");
    }
    const updatedModel = await saveUserProfileMetrics(authUser, formValues);
    setUser(updatedModel);
    setScreen("main");
    await loadDailyData(authUser.id);
  }

  async function handleWaterChange(nextGlasses) {
    if (!user?.id) return;
    const clampedGlasses = Math.max(0, Math.min(100, Math.round(nextGlasses)));
    const reqSeq = ++waterRequestSeqRef.current;
    setWaterGlasses(clampedGlasses);
    setDashboardError(null);
    try {
      await saveTodayHydration(user.id, clampedGlasses);
    } catch (err) {
      if (reqSeq !== waterRequestSeqRef.current) return;
      setDashboardError(err?.message || "Failed to save hydration log.");
      try {
        const persisted = await loadTodayHydration(user.id);
        if (reqSeq === waterRequestSeqRef.current) {
          setWaterGlasses(persisted);
        }
      } catch {
        // Keep existing error banner visible
      }
    }
  }

  async function handleDeleteMeal(mealId) {
    if (!user?.id) return;
    setDashboardError(null);
    try {
      await deleteMealLog(user.id, mealId);
      setTodayMeals((prev) => prev.filter((item) => item.id !== mealId));
    } catch (err) {
      setDashboardError(err?.message || "Failed to delete meal.");
    }
  }

  async function handleLogout() {
    await signOutUser();
    setAuthUser(null);
    setUser(null);
    setTodayMeals([]);
    setWaterGlasses(0);
    setActiveTab("dashboard");
    setScreen("auth");
  }

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.centerContainer]}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color={THEME.accentBlue} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <StatusBar style="light" />

      {screen === "auth" && <AuthView onLogin={signInWithGoogle} externalError={authError} />}

      {screen === "setup" && (
        <GoalSetupView
          user={user}
          canCancel={Boolean(user?.weight && user?.height && user?.age)}
          onCancel={() => setScreen("main")}
          onSave={handleSaveMetrics}
        />
      )}

      {screen === "main" && user && (
        <View style={styles.flexOne}>
          <View style={styles.flexOne}>
            {activeTab === "dashboard" && (
              <DashboardView
                user={user}
                totals={totals}
                todayMeals={todayMeals}
                waterGlasses={waterGlasses}
                onChangeWater={handleWaterChange}
                onDeleteMeal={handleDeleteMeal}
                onRefresh={() => loadDailyData(user.id)}
                onGoToLog={() => setActiveTab("log")}
                errorMsg={dashboardError}
                onDismissError={() => setDashboardError(null)}
              />
            )}

            {activeTab === "log" && (
              <QuickLogView
                userId={user.id}
                onLogComplete={() => loadDailyData(user.id)}
              />
            )}

            {activeTab === "profile" && (
              <ProfileView
                user={user}
                onEditMetrics={() => setScreen("setup")}
                onLogout={handleLogout}
              />
            )}
          </View>

          <View style={[styles.tabBarOuter, { paddingBottom: Math.max(insets.bottom, 8) }]}>
            <View style={styles.tabBarInner}>
              {TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                const color = isActive ? THEME.accentBlue : THEME.textSecondary;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    onPress={() => setActiveTab(tab.id)}
                    style={styles.tabItem}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
                  >
                    <Ionicons
                      name={isActive ? tab.icon : `${tab.icon}-outline`}
                      size={22}
                      color={color}
                    />
                    <Text style={[styles.tabLabel, { color }]}>{tab.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <NutriTrackShell />
    </SafeAreaProvider>
  );
}
