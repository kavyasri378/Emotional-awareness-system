import { promises as fs } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { EMOTIONS } from "@/utils/emotionMapper";

export const runtime = "nodejs";

type DatasetSplit = "train" | "test";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function datasetRootPath() {
  return path.resolve(process.cwd(), "..", "dataset");
}

function isValidSplit(value: string): value is DatasetSplit {
  return value === "train" || value === "test";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const splitQuery = url.searchParams.get("split");
  const emotionQuery = url.searchParams.get("emotion");
  const fileQuery = url.searchParams.get("file");

  if (!splitQuery || !emotionQuery || !fileQuery) {
    return NextResponse.json(
      { message: "Missing split, emotion, or file query params." },
      { status: 400 },
    );
  }

  if (!isValidSplit(splitQuery)) {
    return NextResponse.json({ message: "Invalid split parameter." }, { status: 400 });
  }

  if (!EMOTIONS.includes(emotionQuery as (typeof EMOTIONS)[number])) {
    return NextResponse.json({ message: "Invalid emotion parameter." }, { status: 400 });
  }

  const safeFileName = path.basename(fileQuery);
  if (safeFileName !== fileQuery) {
    return NextResponse.json({ message: "Invalid file name." }, { status: 400 });
  }

  const extension = path.extname(safeFileName).toLowerCase();
  const contentType = CONTENT_TYPES[extension];
  if (!contentType) {
    return NextResponse.json({ message: "Unsupported file format." }, { status: 400 });
  }

  const absolutePath = path.resolve(
    datasetRootPath(),
    splitQuery,
    emotionQuery,
    safeFileName,
  );
  const expectedRoot = path.resolve(datasetRootPath(), splitQuery, emotionQuery);

  if (!absolutePath.startsWith(expectedRoot)) {
    return NextResponse.json({ message: "Invalid file path." }, { status: 400 });
  }

  try {
    const fileBytes = await fs.readFile(absolutePath);
    return new NextResponse(fileBytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ message: "Image file not found." }, { status: 404 });
  }
}
