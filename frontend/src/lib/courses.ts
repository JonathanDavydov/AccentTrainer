export interface Course {
  id: string;
  from: string;
  native: string;
  available: boolean;
}

export const COURSES: Course[] = [
  { id: "es", from: "Spanish", native: "Español", available: true },
  { id: "zh", from: "Mandarin", native: "中文", available: false },
  { id: "ar", from: "Arabic", native: "العربية", available: false },
  { id: "hi", from: "Hindi", native: "हिन्दी", available: false },
  { id: "ko", from: "Korean", native: "한국어", available: false },
  { id: "vi", from: "Vietnamese", native: "Tiếng Việt", available: false },
];

export const UPCOMING_UNITS = [
  { title: "The English r", summary: "a tapped or rolled “r” in “red” and “very”" },
  { title: "Endings that vanish", summary: "“cold” becomes “col”, “asked” becomes “ask”" },
  { title: "Word stress", summary: "“PHOtograph” vs “phoTOgraphy”" },
];
