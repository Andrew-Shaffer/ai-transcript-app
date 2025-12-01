"use client";

import { FormEvent, useMemo, useState } from "react";

type Participant = {
  name: string;
  tasks: string[];
  evidence?: string;
};

type AnalysisResponse = {
  participants: Participant[];
  summary?: string;
  truncated?: boolean;
};

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export default function Home() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [status, setStatus] = useState<{
    type: "idle" | "loading" | "error" | "success";
    message?: string;
  }>({ type: "idle" });

  const participantCount = analysis?.participants.length ?? 0;
  const disableSubmit =
    status.type === "loading" || selectedFile === null || selectedFile.size === 0;

  const fileSummary = useMemo(() => {
    if (!selectedFile) return "";
    const sizeKb = (selectedFile.size / 1024).toFixed(1);
    return `${selectedFile.name} · ${sizeKb} KB`;
  }, [selectedFile]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setAnalysis(null);
    setStatus({ type: "idle" });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedFile) {
      setStatus({ type: "error", message: "Choose a transcript file first." });
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
      setStatus({
        type: "error",
        message: "The transcript must be smaller than 2 MB.",
      });
      return;
    }

    const formData = new FormData();
    formData.append("transcript", selectedFile);

    setStatus({ type: "loading" });
    setAnalysis(null);

    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        body: formData,
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to analyze transcript.");
      }

      setAnalysis(payload);
      setStatus({ type: "success" });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.";
      setStatus({ type: "error", message });
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 py-12 text-zinc-900">
      <main className="mx-auto flex max-w-4xl flex-col gap-8 rounded-3xl bg-white p-8 shadow-lg ring-1 ring-black/5">
        <header className="space-y-4">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">
            Meeting intelligence
          </p>
          <h1 className="text-3xl font-semibold">
            Turn raw meeting transcripts into participant task lists.
          </h1>
          <p className="text-base text-zinc-600">
            Upload a text-based transcript (.txt, .md, .rtf, .json, or .srt).
            The app will ask GPT to identify every speaker and outline what
            they agreed to do.
          </p>
        </header>

        <section>
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4 rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/50 p-6"
          >
            <label className="text-sm font-medium text-zinc-700">
              Transcript file
            </label>
            <input
              type="file"
              name="transcript"
              accept=".txt,.md,.rtf,.json,.srt"
              onChange={handleFileChange}
              className="w-full cursor-pointer rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white"
            />
            {fileSummary && (
              <p className="text-xs text-zinc-500">Selected: {fileSummary}</p>
            )}
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={disableSubmit}
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow disabled:cursor-not-allowed disabled:bg-blue-300"
              >
                {status.type === "loading" ? "Analyzing…" : "Analyze transcript"}
              </button>
              {status.type === "error" && (
                <p className="text-sm text-red-600">{status.message}</p>
              )}
              {status.type === "success" && participantCount > 0 && (
                <p className="text-sm text-emerald-600">
                  Found {participantCount} participants.
                </p>
              )}
            </div>
            <p className="text-xs text-zinc-500">
              We only read enough of the transcript needed to find each
              participant&apos;s commitments (max 15,000 characters per upload).
            </p>
          </form>
        </section>

        {status.type === "loading" && (
          <section className="rounded-2xl border border-zinc-200 bg-zinc-50/80 p-6 text-sm text-zinc-600">
            Running the transcript through GPT. This can take a few seconds for
            longer meetings.
          </section>
        )}

        {analysis && analysis.participants.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-zinc-900">
                Participant task board
              </h2>
              {analysis.truncated && (
                <span className="text-xs font-medium uppercase text-amber-600">
                  Transcript truncated for processing
                </span>
              )}
            </div>
            {analysis.summary && (
              <p className="rounded-2xl bg-blue-50 p-4 text-sm text-blue-900">
                <span className="font-medium">Meeting summary:</span>{" "}
                {analysis.summary}
              </p>
            )}
            <div className="overflow-x-auto rounded-2xl border border-zinc-200">
              <table className="min-w-full divide-y divide-zinc-200 text-sm">
                <thead className="bg-zinc-50">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-zinc-700">
                      Participant
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-zinc-700">
                      Tasks & commitments
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {analysis.participants.map((participant) => (
                    <tr key={participant.name}>
                      <td className="align-top px-4 py-4 text-base font-medium text-zinc-900">
                        {participant.name}
                      </td>
                      <td className="px-4 py-4">
                        <ul className="list-outside list-disc space-y-2 pl-5 text-zinc-700">
                          {participant.tasks.map((task, index) => (
                            <li key={`${participant.name}-${index}`}>{task}</li>
                          ))}
                        </ul>
                        {participant.evidence && (
                          <p className="mt-3 text-xs text-zinc-500">
                            Quote: “{participant.evidence}”
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {analysis && analysis.participants.length === 0 && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            GPT did not find any action items. Double-check that the transcript
            captures speaker names and decisions.
          </section>
        )}
      </main>
    </div>
  );
}
