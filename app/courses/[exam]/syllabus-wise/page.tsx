import Link from "next/link";
import { sql } from "@/lib/db";
import { ChevronRight, Home } from "lucide-react";

type ExamRow = {
  id: number;
  name: string;
  description: string | null;
};

type SyllabusRow = {
  id: number;
  exam_id: number | null;
  course_id: number | null;
  stage: string | null;
  paper: string | null;
  subject: string | null;
  theme: string | null;
  topic: string | null;
  video_name: string | null;
  video_url: string | null;
  notes_name: string | null;
  notes_url: string | null;
  mcqtest_name: string | null;
  mcqtest_url: string | null;
  pyq_name: string | null;
  pyq_url: string | null;
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default async function SyllabusWisePage({
  params,
}: {
  params: Promise<{ exam: string }>;
}) {
  const { exam } = await params;
  const examSlug = exam ?? "";

  let selectedExam: ExamRow | null = null;
  let syllabusRows: SyllabusRow[] = [];
  let courseNames: string[] = [];

  try {
    const exams = await sql<ExamRow[]>`
      SELECT id, name, description
      FROM exams
      ORDER BY name ASC
    `;

    selectedExam = exams.find((item) => slugify(item.name) === examSlug) ?? null;

    if (selectedExam) {
      syllabusRows = await sql<SyllabusRow[]>`
        SELECT
          s.id,
          COALESCE(NULLIF(TO_JSONB(s) ->> 'exam_id', ''), c.exam_id::text)::integer AS exam_id,
          s.course_id,
          COALESCE(TO_JSONB(s) ->> 'stage', TO_JSONB(s) ->> 'subject_stage') AS stage,
          COALESCE(TO_JSONB(s) ->> 'paper', TO_JSONB(s) ->> 'paper_name') AS paper,
          COALESCE(
            TO_JSONB(s) ->> 'title',
            TO_JSONB(s) ->> 'subject_name',
            TO_JSONB(s) ->> 'name'
          ) AS subject,
          NULL::text AS theme,
          NULL::text AS topic,
          NULL::text AS video_name,
          NULL::text AS video_url,
          NULL::text AS notes_name,
          NULL::text AS notes_url,
          NULL::text AS mcqtest_name,
          NULL::text AS mcqtest_url,
          NULL::text AS pyq_name,
          NULL::text AS pyq_url
        FROM subjects AS s
        LEFT JOIN courses AS c ON c.id = s.course_id
        WHERE COALESCE(NULLIF(TO_JSONB(s) ->> 'exam_id', ''), c.exam_id::text) = ${String(selectedExam.id)}
        ORDER BY stage ASC, paper ASC, subject ASC
      `;

      const courses = await sql<{ course_name: string | null }[]>`
        SELECT DISTINCT
          COALESCE(
            NULLIF(TO_JSONB(c) ->> 'title', ''),
            NULLIF(TO_JSONB(c) ->> 'name', ''),
            NULLIF(TO_JSONB(c) ->> 'course_name', '')
          ) AS course_name
        FROM courses AS c
        INNER JOIN subjects AS s ON s.course_id = c.id
        WHERE c.exam_id = ${selectedExam.id}
        ORDER BY course_name ASC
      `;

      courseNames = courses
        .map((course) => course.course_name?.trim() ?? "")
        .filter(Boolean);
    }
  } catch (error) {
    console.error("Failed to load syllabus-wise data:", error);
  }

  const stages = Array.from(
    new Set(syllabusRows.filter((row) => row.stage).map((row) => String(row.stage)))
  )
    .map((stageName) => ({
      name: stageName,
      papers: Array.from(
        new Set(
          syllabusRows
            .filter((row) => String(row.stage) === stageName)
            .map((row) => String(row.paper || "Untitled paper"))
        )
      ).sort(),
    }))
    .filter((stage) => stage.papers.length > 0);

  if (stages.length === 0 && syllabusRows.length > 0) {
    const fallbackStage = "General";
    const papers = Array.from(
      new Set(syllabusRows.map((row) => String(row.paper || "Untitled paper")))
    ).sort();

    if (papers.length > 0) {
      stages.push({ name: fallbackStage, papers });
    }
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_#f8f6f2_0%,_#f2efe9_32%,_#eef0f3_100%)] px-0 py-0 text-slate-900">
      <div className="w-full px-4 py-6 md:px-8">
        {/* Header follows the Exam Page layout: breadcrumb left, exam title right. */}
        <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <nav aria-label="Breadcrumb" className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-600">
            <Link href="/" className="inline-flex items-center gap-2 transition hover:text-slate-900">
              <Home className="h-3.5 w-3.5" />
              <span>Home</span>
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <Link href={`/courses/${examSlug}`} className="tracking-[0.22em] text-slate-900 hover:text-slate-600">
              {selectedExam?.name ?? examSlug.replace(/-/g, " ")}
            </Link>
            {courseNames.map((courseName) => (
              <span key={courseName} className="max-w-[260px] truncate normal-case tracking-normal text-slate-500">
                <ChevronRight className="mr-3 inline h-3.5 w-3.5 text-slate-400" />
                {courseName}
              </span>
            ))}
          </nav>

          <h1 className="text-left text-2xl font-bold leading-tight text-slate-900 sm:text-right md:text-[30px]">
            {selectedExam?.description || selectedExam?.name || "Exam"}
          </h1>
        </div>

        {stages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center text-sm text-slate-600 backdrop-blur-sm">
            No syllabus-wise subjects are available yet.
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
            {stages.map((stage) => (
              <div
                key={stage.name}
                className="group relative flex h-auto w-full max-w-[390px] flex-col gap-3 rounded-[26px] border border-white/80 bg-white/15 p-4 shadow-[0_18px_35px_-22px_rgba(15,23,42,0.5)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:drop-shadow-[0_20px_30px_rgba(15,23,42,0.12)]"
              >
                <div className="flex items-center gap-3">
                  <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl shadow-inner shadow-slate-200/60">
                    <img src="/hcs.png" alt={stage.name} className="h-12 w-auto object-contain" />
                  </div>

                  <div className="text-left">
                    <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                      Stage
                    </div>
                    <div className="text-[15px] font-medium leading-5 text-slate-700">
                      {stage.name}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 rounded-2xl p-3">
                  {stage.papers.map((paper) => {
                    const subjectCount = new Set(
                      syllabusRows
                        .filter(
                          (row) =>
                            String(row.stage ?? "") === stage.name &&
                            String(row.paper || "Untitled paper") === paper &&
                            String(row.subject ?? "").trim() !== ""
                        )
                        .map((row) => String(row.subject).trim())
                    ).size;

                    return (
                      <Link
                        key={paper}
                        href={`/courses/${examSlug}/syllabus-wise/${slugify(paper)}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2 py-2 text-[12px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
                      >
                        <span>{paper}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          {subjectCount} subjects
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
