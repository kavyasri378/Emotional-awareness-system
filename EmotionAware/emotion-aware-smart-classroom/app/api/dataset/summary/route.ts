import { promises as fs } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { createEmptyEmotionCounts } from "@/utils/engagementCalculator";
import { EMOTIONS, type Emotion } from "@/utils/emotionMapper";

export const runtime = "nodejs";

type DatasetSplit = "train" | "test";

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

function datasetRootPath() {
  return path.resolve(process.cwd(), "..", "dataset");
}

async function readFilesForEmotion(split: DatasetSplit, emotion: Emotion) {
  const directoryPath = path.join(datasetRootPath(), split, emotion);

  try {
    const entries = await fs.readdir(directoryPath, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .filter((fileName) => IMAGE_EXTENSIONS.has(path.extname(fileName).toLowerCase()));
  } catch {
    return [];
  }
}

export async function GET() {
  const rootPath = datasetRootPath();

  try {
    await fs.access(rootPath);
  } catch {
    return NextResponse.json(
      {
        available: false,
        root: rootPath,
        message: "Dataset folder was not found. Expected path: ../dataset",
      },
      { status: 404 },
    );
  }

  const splits: DatasetSplit[] = ["train", "test"];
  const payload = {
    available: true,
    root: rootPath,
    splits: {
      train: {
        counts: createEmptyEmotionCounts(),
        files: {} as Record<Emotion, string[]>,
      },
      test: {
        counts: createEmptyEmotionCounts(),
        files: {} as Record<Emotion, string[]>,
      },
    },
  };

  for (const split of splits) {
    for (const emotion of EMOTIONS) {
      const files = await readFilesForEmotion(split, emotion);
      payload.splits[split].counts[emotion] = files.length;
      payload.splits[split].files[emotion] = files.slice(0, 160);
    }
  }

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
