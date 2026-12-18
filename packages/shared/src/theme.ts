// Design tokens extracted from the approved VahanaX prototype (final cascaded CSS).
export const colors = {
  primary: "#0B57D0", primaryPressed: "#0949AD", legacyBlue: "#0B4FD6",
  navy: "#0A2A6B", deepNavy: "#06255C", orange: "#F97316", amber: "#FFB020",
  promo: "#FFEDB0", ink: "#101828", ink2: "#1C2B3A", body: "#344054", body2: "#475467",
  muted: "#667085", muted2: "#5F6B7A", faint: "#8A94A6", placeholder: "#A6B3C6",
  background: "#F2F5FB", scrollBg: "#F7F9FC", homeBg: "#EEF2FB", loginBg: "#DCECFB",
  surface: "#FFFFFF", tint: "#EEF3FE", selectedTint: "#F2F6FF", inputFill: "#F2F5FB", inputFill2: "#F5F8FD",
  border: "#E3E9F2", borderStrong: "#D7E0EE", borderSoft: "#E4EAF4", dashed: "#C9D6EA", divider: "#EEF2F7",
  green: "#159947", greenDark: "#0D6E33", greenTint: "#E3F4E5", greenTint2: "#F2FBF4", greenBorder: "#A9DCB6",
  whatsapp: "#128C4A", pickupGreen: "#17A34A",
  red: "#E63950", rose: "#E11D48", roseTint: "#FFE4EA", redText: "#BE123C",
  warningBg: "#FFF3CF", warningText: "#7A5C00", warningIcon: "#D97706",
  plateBg: "#FFF8D6", plateBorder: "#E8D44D", plateText: "#4A3F00",
  starOn: "#F5B301", starOff: "#D7E0EE", sky: "#5BB8E8",
  rewardsFrom: "#3B1D8F", rewardsTo: "#0B57D0",
} as const;
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 18, xl: 22, pill: 999 } as const;
export const typography = { title: 20, heading: 17, body: 15, small: 13 } as const;
/** Font families loaded in each app (Manrope + Noto Sans Telugu, as in prototype). */
export const fonts = {
  regular: "Manrope_500Medium", semibold: "Manrope_600SemiBold",
  bold: "Manrope_700Bold", extrabold: "Manrope_800ExtraBold",
  teRegular: "NotoSansTelugu_500Medium", teSemibold: "NotoSansTelugu_600SemiBold",
  teBold: "NotoSansTelugu_700Bold", teExtrabold: "NotoSansTelugu_800ExtraBold",
} as const;
