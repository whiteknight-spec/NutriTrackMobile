// Apple Health inspired dark theme and nutrition macro palette
export const THEME = {
  bg: "#000000",
  surface: "#121214",
  surfaceElevated: "#1C1C1E",
  border: "#2C2C2E",
  textPrimary: "#FFFFFF",
  textSecondary: "#8E8E93",
  accentBlue: "#0A84FF",
  accentOrange: "#FF9F0A",
  accentGreen: "#30D158",
  accentPink: "#FF375F",
  accentYellow: "#FFD60A",
  danger: "#FF453A",
  dangerBg: "rgba(255, 69, 58, 0.14)",
};

export const MACRO_CONFIG = [
  { key: "calories", targetKey: "targetCals", label: "Calories", unit: "kcal", color: THEME.accentOrange },
  { key: "protein", targetKey: "targetProtein", label: "Protein", unit: "g", color: THEME.accentBlue },
  { key: "carbs", targetKey: "targetCarbs", label: "Carbs", unit: "g", color: THEME.accentYellow },
  { key: "fat", targetKey: "targetFat", label: "Fat", unit: "g", color: THEME.accentPink },
  { key: "fiber", targetKey: "targetFiber", label: "Fiber", unit: "g", color: THEME.accentGreen },
];

export const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

export const GOAL_OPTIONS = [
  { value: "fat_loss", label: "Fat Loss", deltaLabel: "-400 kcal" },
  { value: "maintenance", label: "Maintain", deltaLabel: "TDEE" },
  { value: "muscle_gain", label: "Muscle Gain", deltaLabel: "+350 kcal" },
];
