import { EMOTIONS, type Emotion } from "@/utils/emotionMapper";

export type EmotionCountMap = Record<Emotion, number>;

export type EngagementMetrics = {
  engagement: number;
  confusion: number;
  distracted: number;
};

export type EmotionEvent = {
  emotion: Emotion;
  timestamp: number;
};

export type TrendPoint = {
  time: string;
  engagement: number;
  confusion: number;
  distracted: number;
};

export function createEmptyEmotionCounts(): EmotionCountMap {
  return {
    angry: 0,
    disgust: 0,
    fear: 0,
    happy: 0,
    sad: 0,
    surprise: 0,
    neutral: 0,
  };
}

export function countTotalSamples(emotionCounts: EmotionCountMap): number {
  return EMOTIONS.reduce((sum, emotion) => sum + emotionCounts[emotion], 0);
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function toPercent(count: number, total: number): number {
  if (total === 0) {
    return 0;
  }
  return (count / total) * 100;
}

export function calculateMetrics(emotionCounts: EmotionCountMap): EngagementMetrics {
  const total = countTotalSamples(emotionCounts);

  if (total === 0) {
    return {
      engagement: 0,
      confusion: 0,
      distracted: 0,
    };
  }

  const engagedCount =
    emotionCounts.happy + emotionCounts.neutral + emotionCounts.surprise;
  const confusionCount = emotionCounts.sad + emotionCounts.fear;
  const distractedCount = emotionCounts.angry + emotionCounts.disgust;

  return {
    engagement: roundToOneDecimal(toPercent(engagedCount, total)),
    confusion: roundToOneDecimal(toPercent(confusionCount, total)),
    distracted: roundToOneDecimal(toPercent(distractedCount, total)),
  };
}

export function buildCountsFromEvents(events: EmotionEvent[]): EmotionCountMap {
  const counts = createEmptyEmotionCounts();

  for (const event of events) {
    counts[event.emotion] += 1;
  }

  return counts;
}

export function limitEventsToWindow(
  events: EmotionEvent[],
  windowMs: number,
  now = Date.now(),
): EmotionEvent[] {
  return events.filter((event) => now - event.timestamp <= windowMs);
}

export function buildInsightMessages(metrics: EngagementMetrics): string[] {
  const messages: string[] = [];

  if (metrics.confusion > 40) {
    messages.push("Students seem confused. Consider re-explaining the topic.");
  }

  if (metrics.distracted > 30) {
    messages.push("Students are distracted. Try interactive activity.");
  }

  if (metrics.engagement > 60) {
    messages.push("Great engagement! Continue current teaching method.");
  }

  return messages;
}
