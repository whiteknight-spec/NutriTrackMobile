import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { THEME } from "../theme";
import { styles } from "../styles";

export function ProgressRing({ value, target, color, size = 140, strokeWidth = 11 }) {
  const safeTarget = target > 0 ? target : 1;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const percent = Math.min(Math.max((value || 0) / safeTarget, 0), 1);
  const strokeDashoffset = circumference - percent * circumference;

  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View style={{ width: size, height: size, transform: [{ rotate: "-90deg" }] }}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={THEME.border}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      </View>
      <View style={[StyleSheet.absoluteFillObject, styles.centerContainer]}>
        <Text style={styles.ringValueText}>{Math.round(value || 0)}</Text>
        <Text style={styles.ringSubText}>/ {Math.round(safeTarget)} kcal</Text>
      </View>
    </View>
  );
}
