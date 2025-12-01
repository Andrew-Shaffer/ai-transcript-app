import { NextResponse } from "next/server";
import OpenAI from "openai";

const MAX_TRANSCRIPT_CHARS = 15_000;

const responseSchema = {
  name: "participant_tasks",
  strict: false,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      summary: {
        type: "string",
        description: "One or two sentences summarizing the meeting outcomes.",
      },
      participants: {
        type: "array",
        description: "Each meeting participant and the tasks they own.",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            name: {
              type: "string",
              description: "Participant name or label used in the transcript.",
            },
            tasks: {
              type: "array",
              description: "Action items the participant agreed to complete.",
              items: {
                type: "string",
              },
            },
            evidence: {
              type: "string",
              description:
                "Optional short quote backing why the tasks were assigned.",
            },
          },
          required: ["name", "tasks"],
        },
      },
    },
    required: ["participants"],
  },
} as const;

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      { error: "Set OPENAI_API_KEY to enable GPT analysis." },
      { status: 500 },
    );
  }

  const formData = await request.formData();
  const file = formData.get("transcript");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Upload a transcript file before analyzing." },
      { status: 400 },
    );
  }

  const transcript = (await file.text()).trim();

  if (!transcript) {
    return NextResponse.json(
      { error: "The transcript file is empty." },
      { status: 400 },
    );
  }

  const shortenedTranscript =
    transcript.length > MAX_TRANSCRIPT_CHARS
      ? `${transcript.slice(0, MAX_TRANSCRIPT_CHARS)}`
      : transcript;

  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.2,
      response_format: {
        type: "json_schema",
        json_schema: responseSchema,
      },
      messages: [
        {
          role: "system",
          content:
            "You are an expert at parsing and analyzing meeting transcripts. " +
            "Your job is to: (1) First, parse and normalize the transcript format - it may be plain text, " +
            "SRT subtitles, JSON, or other formats. Convert it into a clear transcript with speaker names and their statements. " +
            "(2) Then, analyze the normalized transcript to find concrete action items. " +
            "Group quotes by participant, remove duplicates, and only return items that clearly imply ownership.",
        },
        {
          role: "user",
          content: `
The following content is a meeting transcript that may be in various formats (plain text, SRT, JSON, etc.).

STEP 1: First, parse and normalize this transcript into a clear format with speaker names and their statements.
STEP 2: Then, extract every participant name and the tasks they promised to complete from the normalized transcript.

Guidelines:
- The transcript may be in any format - parse it intelligently to identify speakers and their statements
- Tasks should be action-oriented sentences
- Merge duplicate names and combine their tasks
- If no commitments were made, return an empty participant list
- Every response must follow the JSON schema you were given

Raw transcript content:
${shortenedTranscript}
          `.trim(),
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;

    if (!content) {
      throw new Error("GPT returned an empty response.");
    }

    const structured = JSON.parse(content);

    return NextResponse.json({
      participants: structured.participants ?? [],
      summary: structured.summary ?? "",
      truncated: transcript.length > MAX_TRANSCRIPT_CHARS,
    });
  } catch (error) {
    console.error("Transcript analysis failed:", error);
    
    // Extract more detailed error information
    let errorMessage = "Unable to analyze the transcript right now.";
    if (error instanceof Error) {
      errorMessage = error.message;
    } else if (typeof error === "object" && error !== null) {
      // Handle OpenAI API errors
      if ("status" in error && "error" in error) {
        const apiError = error as { status?: number; error?: { message?: string } };
        errorMessage = apiError.error?.message || `API error (status: ${apiError.status})`;
      } else if ("message" in error) {
        errorMessage = String((error as { message: unknown }).message);
      }
    }
    
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 },
    );
  }
}

