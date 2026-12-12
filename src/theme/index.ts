import { StyleSheet } from "react-native";

export const colors = {
  canvas: "#F4EFE4", surface: "#FCFAF5", shell: "#E9E4D9", rail: "#171511",
  ink: "#171511", muted: "#696763", faint: "#8A8883", border: "#E1DFDA",
  pine: "#1F3D38", pineLight: "#EFEFEA", clay: "#9C4A3C", clayLight: "#F6EFEA",
  sage: "#3F6B56", sageLight: "#E3E7E0", ochre: "#A87A2A", ochreLight: "#F1E9DB",
  slate: "#3F5F7A", slateLight: "#E3E6E5", plum: "#6A4C6B", white: "#FFFFFF",
};
export const common = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  scroll: { paddingHorizontal: 22, paddingBottom: 32 },
  heading: { fontSize: 27, lineHeight: 32, fontWeight: "700", color: colors.ink, letterSpacing: -0.6 },
  subheading: { fontSize: 14, color: colors.muted, marginTop: 6, lineHeight: 20 },
  card: { backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 17 },
  label: { fontSize: 11, fontWeight: "700", color: colors.muted, letterSpacing: 1.2, textTransform: "uppercase" },
});
