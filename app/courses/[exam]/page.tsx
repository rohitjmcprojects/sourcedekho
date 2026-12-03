import Link from "next/link";
import { sql } from "@/lib/db";
import { ChevronRight, Home } from "lucide-react";

type ExamRow = {
  id: number;
  name: string;
  description: string | null;
};

type CategoryRow = {
  category: string;
  title: string | null;
  description: string | null;
};

type NoticeRow = {
  id: number;
  title: string;
  message: string;
  category: string;
  link_url: string | null;
  published_at: string | Date;
  is_pinned: boolean;
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatNoticeDate(value: string | Date) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

const stickyNotePalettes = [
  {
    card: "border-[#e8d77f] bg-[#fff3a6]",
    label: "border-[#d8c36b] bg-[#fff9d8]/95 text-[#74602a]",
  },
  {
    card: "border-[#e8b887] bg-[#ffe0bd]",
    label: "border-[#d99b65] bg-[#fff1e2]/95 text-[#86512b]",
  },
  {
    card: "border-[#b9d7a9] bg-[#e2f2d8]",
    label: "border-[#a5c795] bg-[#f3ffed]/95 text-[#496b40]",
  },
];

export default async function ExamPage({
  params,
  searchParams,
}: {
  params: Promise<{ exam: string }>;
  searchParams?: Promise<{ noticeTab?: string }>;
}) {
  const { exam } = await params;
  const query = searchParams ? await searchParams : {};
  const slug = exam ?? "";
  const noticeTab = query.noticeTab === "old" ? "old" : "latest";

  let selectedExam: ExamRow | null = null;
  let categories: CategoryRow[] = [];
  let notices: NoticeRow[] = [];
  let noticeBoardAvailable = true;

  // Fetch each data source independently so a missing/unavailable table
  // does not prevent the other dashboard sections from loading.
  try {
    const exams = await sql<ExamRow[]>`
      SELECT id, name, description
      FROM exams
      ORDER BY name ASC
    `;

    selectedExam =
      exams.find((item) => slugify(item.name) === slug) ?? null;

    if (selectedExam) {
      try {
        const rows = await sql<CategoryRow[]>`
          SELECT DISTINCT category, title, description
          FROM courses
          WHERE exam_id = ${selectedExam.id}
          ORDER BY category ASC
        `;

        categories = rows
          .filter((row) => row.category)
          .map((row) => ({
            category: row.category,
            title: row.title ?? row.category,
            description:
              row.description ??
              "Preparation resources and course access.",
          }));
      } catch (error) {
        console.error("Failed to load exam course categories:", error);
      }
    }
  } catch (error) {
    console.error("Failed to load exams:", error);
  }

  // Notice Board remains dynamic and uses the same NoticeBoard table
  // and latest/old (is_pinned) filtering as the dashboard.
  try {
    notices = await sql<NoticeRow[]>`
      SELECT id, title, message, category, link_url, published_at, is_pinned
      FROM "NoticeBoard"
      WHERE is_active = TRUE
        AND (expires_at IS NULL OR expires_at >= NOW())
      ORDER BY is_pinned DESC, published_at DESC, id DESC
    `;
  } catch (error) {
    console.error("Failed to load Notice Board:", error);
    noticeBoardAvailable = false;
  }

  const pageTitle = selectedExam?.name ?? "Exam";
  const pageDescription =
    selectedExam?.description ??
    "Preparation resources and course access.";

  const visibleNotices = notices.filter((notice) =>
    noticeTab === "latest" ? notice.is_pinned : !notice.is_pinned,
  );

  const noticesByCategory = visibleNotices.reduce<
    Record<string, NoticeRow[]>
  >((groups, notice) => {
    const category = notice.category?.trim() || "General";
    (groups[category] ||= []).push(notice);
    return groups;
  }, {});

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_#f8f6f2_0%,_#f2efe9_32%,_#eef0f3_100%)] px-0 py-0 text-slate-900">
      <div className="w-full px-3 py-4 lg:px-5">
        {/* Breadcrumb and exam identity on one line */}
        <div className="mb-5 flex min-h-12 w-full flex-nowrap items-center justify-between gap-4 px-1">
          <nav aria-label="Breadcrumb" className="min-w-0 shrink-0">
            <ol className="flex items-center gap-2 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.16em]">
              <li>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 text-slate-500 transition hover:text-teal-700 hover:underline"
                >
                  <Home className="h-3.5 w-3.5" />
                  Home
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </li>
              <li aria-current="page" className="text-slate-700">
                {pageTitle}
              </li>
            </ol>
          </nav>

          <header className="flex min-w-0 flex-1 items-center justify-end text-right">
            <p className="whitespace-nowrap text-lg font-bold leading-tight tracking-tight text-slate-800 sm:text-2xl lg:text-3xl">
              {pageDescription}
            </p>
          </header>
        </div>

        {/* Three-section dashboard */}
        <div className="grid w-full items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,30%)_minmax(310px,1fr)]">
          {/* COURSES */}
          <section className="min-w-0">
            <div className="mb-4 px-1">
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                Courses
              </h2>
              <div className="mt-2 h-1 w-16 rounded-full bg-sky-500" />
            </div>

            {categories.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center text-sm text-slate-600 backdrop-blur-sm">
                No course categories are available for this exam yet.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {categories.map((item) => {
                  const category = item.category;
                  const categorySlug = slugify(category);
                  const normalizedCategory = category.toLowerCase();
                  const isDayWise = normalizedCategory.includes("day");
                  const isSyllabusWise =
                    normalizedCategory.includes("syllabus");

                  const categoryHref = isDayWise
                    ? `/courses/${slug}/day-wise`
                    : isSyllabusWise
                      ? `/courses/${slug}/syllabus-wise`
                      : `/courses/${slug}/${categorySlug}`;

                  return (
                    <Link
                      key={category}
                      href={categoryHref}
                      className="group relative flex min-h-[112px] w-full items-center gap-2 rounded-[22px] border border-white/90 bg-white/55 px-3 py-2.5 shadow-[0_12px_28px_-22px_rgba(15,23,42,0.38)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-sky-100 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2"
                      aria-label={`Open ${category}`}
                    >
                      <div className="relative flex h-full w-[35%] shrink-0 items-center justify-center px-2 py-1">
                        <div className="absolute bottom-2 h-6 w-20 rounded-full bg-slate-900/10 blur-xl" />
                        <img
                          src="/hcs.png"
                          alt=""
                          className="relative z-10 h-auto max-h-[78px] w-full object-contain drop-shadow-[0_8px_12px_rgba(15,23,42,0.14)] transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>

                      <div className="flex min-w-0 flex-1 items-center overflow-hidden border-l border-slate-200/80 py-1 pl-3 pr-2">
                        <div className="text-left">
                          <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                            {category}
                          </div>
                          <div className="line-clamp-2 text-[15px] font-semibold leading-5 text-slate-800">
                            {item.title ?? category}
                          </div>
                          <div className="mt-1 line-clamp-2 text-[10px] leading-[1.1rem] text-slate-500">
                            {item.description}
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* TOOLS */}
          <section className="min-w-0">
            <div className="mb-4 px-1">
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                Tools
              </h2>
              <div className="mt-2 h-1 w-16 rounded-full bg-cyan-700" />
            </div>

            <div className="min-h-[150px] rounded-[26px] border border-dashed border-slate-300/80 bg-white/35 px-5 py-6 text-center text-sm text-slate-500 backdrop-blur-sm">
              Services and tools will be added here soon.
            </div>
          </section>

          {/* NOTICE BOARD */}
          <aside className="min-w-0">
            <section
              aria-labelledby="notice-board-heading"
              className="overflow-visible rounded-[24px] border-0 bg-transparent shadow-none"
            >
              <div className="mb-4 flex min-h-[44px] items-center justify-between gap-3 px-1">
                <div>
                  <h2
                    id="notice-board-heading"
                    className="text-xl font-extrabold tracking-tight text-slate-900"
                  >
                    Notice Board
                  </h2>
                  <div className="mt-2 h-1 w-16 rounded-full bg-blue-600" />
                </div>

                {noticeBoardAvailable && (
                  <Link
                    href={
                      noticeTab === "latest"
                        ? `?noticeTab=old`
                        : `?noticeTab=latest`
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-extrabold text-slate-700 shadow-sm transition hover:bg-slate-50"
                  >
                    {noticeTab === "latest" ? "More" : "Latest"}
                    <span aria-hidden="true">→</span>
                  </Link>
                )}
              </div>

              <div className="space-y-3 bg-transparent px-0 pb-3 pt-1">
                {!noticeBoardAvailable ? (
                  <p className="rounded-xl bg-[#fffdf4] p-4 text-sm text-slate-600">
                    Notice Board setup pending. Run the supplied SQL schema to
                    create the NoticeBoard table.
                  </p>
                ) : visibleNotices.length ? (
                  <div className="space-y-3">
                    {Object.entries(noticesByCategory).map(
                      ([category, categoryNotices], index) => {
                        const palette =
                          stickyNotePalettes[
                            index % stickyNotePalettes.length
                          ];

                        return (
                          <article
                            key={category}
                            className={`relative isolate mt-1 overflow-hidden border px-4 pb-4 pt-9 [border-radius:5px_7px_5px_4px] transition-all duration-200 hover:-translate-y-0.5 ${
                              index % 3 === 1
                                ? "[transform:rotate(0.18deg)]"
                                : index % 3 === 2
                                  ? "[transform:rotate(-0.12deg)]"
                                  : "[transform:rotate(-0.2deg)]"
                            } [background-image:linear-gradient(174deg,rgba(255,255,255,0.34)_0%,rgba(255,255,255,0.08)_42%,rgba(105,72,25,0.07)_100%),radial-gradient(ellipse_at_12%_18%,rgba(255,255,255,0.42),transparent_40%),radial-gradient(ellipse_at_82%_75%,rgba(120,78,25,0.09),transparent_45%),repeating-linear-gradient(168deg,transparent_0px,rgba(105,75,35,0.035)_1px,transparent_2px,transparent_13px)] before:pointer-events-none before:absolute before:inset-0 before:z-0 before:content-[''] before:bg-[linear-gradient(13deg,transparent_0%,rgba(112,78,35,0.09)_16%,rgba(255,255,255,0.25)_18%,transparent_21%,transparent_48%,rgba(112,78,35,0.07)_50%,rgba(255,255,255,0.22)_52%,transparent_55%),linear-gradient(157deg,transparent_0%,rgba(112,78,35,0.07)_23%,rgba(255,255,255,0.22)_25%,transparent_28%,transparent_68%,rgba(112,78,35,0.06)_70%,rgba(255,255,255,0.20)_72%,transparent_75%),radial-gradient(ellipse_at_35%_45%,rgba(255,255,255,0.22),transparent_36%),radial-gradient(ellipse_at_68%_30%,rgba(120,82,35,0.07),transparent_34%)] after:pointer-events-none after:absolute after:right-0 after:top-0 after:z-10 after:h-full after:w-[52px] after:content-[''] after:[clip-path:polygon(100%_0,100%_100%,0_96%,20%_90%,34%_82%,42%_72%,53%_62%,65%_51%,73%_39%,82%_27%,91%_14%)] after:bg-[linear-gradient(270deg,rgba(105,70,25,0.30)_0%,rgba(255,245,190,0.88)_24%,rgba(255,255,255,0.45)_48%,rgba(135,92,35,0.20)_78%,rgba(255,255,255,0.10)_100%)] after:drop-shadow-[-5px_2px_4px_rgba(75,50,20,0.24)] ${palette.card}`}
                          >
                            <span
                              aria-hidden="true"
                              className="absolute left-1/2 top-[-9px] z-20 h-5 w-5 -translate-x-1/2 rounded-full border border-[#9f2525] bg-[radial-gradient(circle_at_30%_25%,#ffb2a4_0%,#e64b43_30%,#b91f27_70%,#76151b_100%)] shadow-[0_2px_3px_rgba(45,20,10,0.32),inset_0_1px_2px_rgba(255,255,255,0.65),inset_0_-2px_3px_rgba(70,0,0,0.35)]"
                            />
                            <span
                              className={`absolute left-3 top-3 z-10 inline-flex max-w-[70%] items-center rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.12em] ${palette.label}`}
                            >
                              {category}
                            </span>

                            <ul className="relative z-10 list-disc space-y-2 pl-4">
                              {categoryNotices.map((notice) => (
                                <li
                                  key={notice.id}
                                  className="text-[11px] leading-[1.3rem] text-slate-700"
                                >
                                  <div>
                                    <time
                                      className="font-semibold tabular-nums text-slate-500"
                                      dateTime={new Date(
                                        notice.published_at,
                                      ).toISOString()}
                                    >
                                      {formatNoticeDate(notice.published_at)}
                                    </time>
                                    <span className="px-1 text-slate-500">
                                      -
                                    </span>
                                    <span className="font-extrabold text-slate-800">
                                      {notice.title}
                                    </span>
                                  </div>

                                  <p className="mt-0.5 whitespace-pre-line text-[11px] leading-[1.35rem] text-slate-600">
                                    {notice.message}
                                  </p>

                                  {notice.link_url && (
                                    <a
                                      href={notice.link_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800 transition hover:bg-emerald-100"
                                    >
                                      View details{" "}
                                      <span aria-hidden="true">↗</span>
                                    </a>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </article>
                        );
                      },
                    )}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-transparent px-4 py-8 text-center text-sm text-slate-500">
                    {noticeTab === "latest"
                      ? "No latest notices. Check the old notices."
                      : "No old notices at the moment."}
                  </p>
                )}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
