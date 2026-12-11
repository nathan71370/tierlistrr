// Default tier rows for a freshly created list, most intense (S) to calmest (D).
// These colours are content: they belong to the lists, not to the interface.
export const DEFAULT_TIERS: { label: string; color: string }[] = [
  { label: "S", color: "#b84527" },
  { label: "A", color: "#d85b3d" },
  { label: "B", color: "#e89178" },
  { label: "C", color: "#6b8e65" },
  { label: "D", color: "#b9c6b3" },
];

// Palette offered when editing a tier's color.
export const TIER_COLORS = [
  "#b84527",
  "#d85b3d",
  "#e89178",
  "#b9c6b3",
  "#6b8e65",
  "#4d6b48",
  "#4a4340",
  "#8a8076",
];

export const POOL_ID = "__pool__";

// Synthetic "participant" id for the aggregated average / leaderboard view.
export const CONSENSUS_ID = "__consensus__";
