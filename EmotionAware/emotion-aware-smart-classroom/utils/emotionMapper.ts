export const EMOTIONS = [
  "angry",
  "disgust",
  "fear",
  "happy",
  "sad",
  "surprise",
  "neutral",
] as const;

export type Emotion = (typeof EMOTIONS)[number];

export const EMOTION_LABELS: Record<Emotion, string> = {
  angry: "Angry",
  disgust: "Disgust",
  fear: "Fear",
  happy: "Happy",
  sad: "Sad",
  surprise: "Surprise",
  neutral: "Neutral",
};

export type EngagementCategory =
  | "Engaged"
  | "Attentive"
  | "Confused"
  | "Distracted"
  | "Active";

const EMOTION_CATEGORY_MAP: Record<Emotion, EngagementCategory> = {
  happy: "Engaged",
  neutral: "Attentive",
  sad: "Confused",
  fear: "Confused",
  angry: "Distracted",
  disgust: "Distracted",
  surprise: "Active",
};

export function mapEmotionToCategory(emotion: Emotion): EngagementCategory {
  return EMOTION_CATEGORY_MAP[emotion];
}

export const CATEGORY_LABELS: EngagementCategory[] = [
  "Engaged",
  "Attentive",
  "Active",
  "Confused",
  "Distracted",
];
