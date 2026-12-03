import Link from "next/link";
import { sql } from "@/lib/db";

type ExamRow = { id: number; name: string; description: string | null };
type VirtualLibraryRow = {
  id: number; title: string; description: string | null; image_url: string | null;
  slug: string; redirect_url: string | null; display_order: number;
};
type NoticeRow = {
  id: number; title: string; message: string; category: string;
  link_url: string | null; published_at: string | Date; is_pinned: boolean;
};

function toExamSlug(name: string) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function formatNoticeDate(value: string | Date) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

type DashboardPageProps = {
  searchParams?: Promise<{ noticeTab?: string }>;
};

const stickyNotePalettes = [
  {
    card: "border-[#e8d77f] bg-[#fff3a6]",
    label: "border-[#d8c36b] bg-[#fff9d8]/95 text-[#74602a]",
    fold: "after:bg-[linear-gradient(135deg,rgba(0,0,0,0.08)_0%,rgba(255,255,255,0.75)_48%,#f2e58f_50%)]",
  },
  {
    card: "border-[#e8b887] bg-[#ffe0bd]",
    label: "border-[#d99b65] bg-[#fff1e2]/95 text-[#86512b]",
    fold: "after:bg-[linear-gradient(135deg,rgba(0,0,0,0.07)_0%,rgba(255,255,255,0.78)_48%,#f4c99f_50%)]",
  },
  {
    card: "border-[#b9d7a9] bg-[#e2f2d8]",
    label: "border-[#a5c795] bg-[#f3ffed]/95 text-[#496b40]",
    fold: "after:bg-[linear-gradient(135deg,rgba(0,0,0,0.07)_0%,rgba(255,255,255,0.78)_48%,#cfe5c2_50%)]",
  },
];

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const params = searchParams ? await searchParams : {};
  const noticeTab = params.noticeTab === "old" ? "old" : "latest";
  let exams: ExamRow[] = [];
  let virtualLibraries: VirtualLibraryRow[] = [];
  let notices: NoticeRow[] = [];
  let noticeBoardAvailable = true;

  try {
    const [examRows, libraryRows, noticeRows] = await Promise.all([
      sql<ExamRow[]>`SELECT id, name, description FROM exams ORDER BY name ASC`,
      sql<VirtualLibraryRow[]>`
        SELECT id, title, description, image_url, slug, redirect_url, display_order
        FROM "VirtualLibrary" WHERE is_active = TRUE ORDER BY display_order ASC, id ASC
      `,
      sql<NoticeRow[]>`
        SELECT id, title, message, category, link_url, published_at, is_pinned
        FROM "NoticeBoard"
        WHERE is_active = TRUE AND (expires_at IS NULL OR expires_at >= NOW())
        ORDER BY is_pinned DESC, published_at DESC, id DESC
      `,
    ]);
    exams = examRows;
    virtualLibraries = libraryRows;
    notices = noticeRows;
  } catch (error) {
    console.error("Failed to load dashboard data:", error);
    // Fallback keeps existing dashboard cards working before NoticeBoard is created.
    try {
      const [examRows, libraryRows] = await Promise.all([
        sql<ExamRow[]>`SELECT id, name, description FROM exams ORDER BY name ASC`,
        sql<VirtualLibraryRow[]>`
          SELECT id, title, description, image_url, slug, redirect_url, display_order
          FROM "VirtualLibrary" WHERE is_active = TRUE ORDER BY display_order ASC, id ASC
        `,
      ]);
      exams = examRows;
      virtualLibraries = libraryRows;
      noticeBoardAvailable = false;
    } catch (fallbackError) {
      console.error("Failed to load dashboard cards:", fallbackError);
    }
  }

  const hasCards = exams.length > 0 || virtualLibraries.length > 0;
  const visibleNotices = notices.filter((notice) =>
    noticeTab === "latest" ? notice.is_pinned : !notice.is_pinned
  );
  const noticesByCategory = visibleNotices.reduce<Record<string, NoticeRow[]>>((groups, notice) => {
    const category = notice.category?.trim() || "General";
    (groups[category] ||= []).push(notice);
    return groups;
  }, {});

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_#f8f6f2_0%,_#f2efe9_32%,_#eef0f3_100%)] px-0 py-0 text-slate-900">
      <div className="grid w-full items-start gap-5 px-3 py-4 lg:px-5 xl:grid-cols-[280px_minmax(0,1fr)_360px]">
        {/* Left column: Courses stacked vertically */}
        <section className="min-w-0">
          <div className="mb-4 px-1">
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Content</h2>
            <div className="mt-2 h-1 w-16 rounded-full bg-sky-500" />
          </div>
          {exams.length ? (
            <div className="flex flex-col gap-4">
              {exams.map((exam) => (
                <Link
                  key={`exam-${exam.id}`}
                  href={`/courses/${toExamSlug(exam.name)}`}
                  className="group relative flex min-h-[145px] w-full items-center justify-center gap-2 rounded-[26px] border border-white/90 bg-white/55 px-3 py-4 shadow-[0_12px_28px_-22px_rgba(15,23,42,0.38)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-sky-100"
                  aria-label={exam.name}
                >
                  <div className="relative flex h-full items-center justify-center px-3 py-2">
                    <div className="absolute bottom-4 h-9 w-24 rounded-full bg-slate-900/10 blur-xl" />
                    <img
                      src="/hcs.png"
                      alt={exam.name}
                      className="relative z-10 h-auto w-full max-w-[76%] max-h-[105px] object-contain drop-shadow-[0_20px_30px_rgba(15,23,42,0.16)]"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 items-center overflow-hidden p-2">
                    <div className="line-clamp-4 text-sm leading-5 text-slate-700">
                      {exam.description || "Preparation resources and course access."}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-5 text-center text-sm text-slate-500">
              No courses available.
            </p>
          )}
        </section>

        {/* Middle column: Virtual Library cards */}
        <section className="min-w-0">
          <div className="mb-4 px-1">
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Mastering Exam Services</h2>
            <div className="mt-2 h-1 w-16 rounded-full bg-cyan-700" />
          </div>
          {virtualLibraries.length ? (
            <div className="flex flex-col items-start gap-5">
              {virtualLibraries.map((library) => (
                <Link
                  key={`virtual-library-${library.id}`}
                  href={`/virtual-library/${library.slug}`}
                  aria-label={`Open ${library.title}`}
                  className="group relative flex min-h-[250px] w-full items-center overflow-hidden rounded-[28px] border border-slate-200/90 bg-[linear-gradient(120deg,#f0fff8_0%,#ffffff_38%,#f8fbff_100%)] px-5 py-5 shadow-[0_14px_30px_-22px_rgba(15,23,42,0.32)] transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
                >
                  <div className="relative z-10 flex h-full w-[42%] shrink-0 items-center justify-center pr-3">
                    <img
                      src={library.image_url || "/vlib.png"}
                      alt="A shared study space for aspirants"
                      className="h-auto w-full max-w-full max-h-[215px] object-contain drop-shadow-[0_12px_16px_rgba(15,23,42,0.16)] transition-transform duration-300 group-hover:scale-[1.05]"
                    />
                  </div>
                  <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-center pl-2">
                    <span className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white/85 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.15em] text-emerald-700 shadow-sm">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Study together
                    </span>
                    <h2 className="text-[22px] font-extrabold leading-tight tracking-tight text-slate-900">
                      {library.title}
                    </h2>
                    <p className="mt-2 line-clamp-3 text-sm leading-[1.45rem] text-slate-600">
                      {library.description || "Join fellow aspirants, study at your own pace, and stay motivated together. Your study companions are here."}
                    </p>
                    <span className="mt-4 inline-flex w-fit items-center gap-2 rounded-full border border-emerald-300 bg-white/90 px-4 py-2.5 text-xs font-bold text-emerald-800 transition group-hover:border-emerald-700 group-hover:bg-emerald-700 group-hover:text-white">
                      Enter Reading Hall <span aria-hidden="true">→</span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-5 text-center text-sm text-slate-500">
              No library resources available.
            </p>
          )}
        </section>

        {/* Right column: Notice Board */}
        <aside className="min-w-0">
          <section
            aria-labelledby="notice-board-heading"
            className="overflow-visible rounded-[24px] border-0 bg-transparent shadow-none"
          >
            <div className="flex items-center justify-between gap-3 bg-transparent px-1 pb-1 pt-2">
              <div>
                <h2 id="notice-board-heading" className="text-xl font-extrabold tracking-tight text-slate-900">
                  Notice Board
                </h2>
                <div className="mt-2 h-1 w-16 rounded-full bg-blue-600" />
              </div>
              {noticeBoardAvailable && (
                <Link
                  href={noticeTab === "latest" ? "?noticeTab=old" : "?noticeTab=latest"}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-extrabold text-slate-700 shadow-sm transition hover:bg-slate-50"
                >
                  {noticeTab === "latest" ? "More" : "Latest"}
                  <span aria-hidden="true">→</span>
                </Link>
              )}
            </div>

            <div className="space-y-3 bg-transparent px-0 pt-1 pb-3">
              {!noticeBoardAvailable ? (
                <p className="rounded-xl bg-[#fffdf4] p-4 text-sm text-slate-600 shadow-md">
                  Notice Board setup pending. Run the supplied SQL schema to create the NoticeBoard table.
                </p>
              ) : visibleNotices.length ? (
                <div className="space-y-3">
                  {Object.entries(noticesByCategory).map(([category, categoryNotices], index) => {
                    const palette = stickyNotePalettes[index % stickyNotePalettes.length];
                    return (
                    <article
                      key={category}
                      className={`relative mt-1 overflow-hidden border px-3.5 pb-3 pt-8 [border-radius:3px_9px_4px_7px] transition-all duration-200 hover:-translate-y-1 ${index % 3 === 1 ? "[transform:rotate(0.18deg)]" : index % 3 === 2 ? "[transform:rotate(-0.12deg)]" : "[transform:rotate(-0.2deg)]"} [background-image:linear-gradient(174deg,rgba(255,255,255,0.42)_0%,rgba(255,255,255,0.12)_38%,rgba(90,65,20,0.045)_100%),repeating-linear-gradient(171deg,transparent_0px,rgba(100,75,35,0.035)_1px,transparent_3px,transparent_17px),repeating-linear-gradient(12deg,transparent_0px,rgba(255,255,255,0.16)_1px,transparent_3px,transparent_23px),radial-gradient(ellipse_at_22%_18%,rgba(255,255,255,0.30),transparent_45%),radial-gradient(ellipse_at_75%_78%,rgba(90,65,20,0.08),transparent_48%)] before:pointer-events-none before:absolute before:inset-0 before:opacity-80 before:content-[''] before:bg-[linear-gradient(23deg,transparent_0%,rgba(105,78,38,0.08)_22%,transparent_23%,transparent_51%,rgba(255,255,255,0.28)_52%,transparent_54%),linear-gradient(157deg,transparent_0%,rgba(105,78,38,0.07)_28%,transparent_30%,transparent_67%,rgba(255,255,255,0.24)_69%,transparent_71%),linear-gradient(83deg,transparent_0%,rgba(105,78,38,0.045)_44%,transparent_46%,transparent_81%,rgba(255,255,255,0.22)_83%,transparent_85%),radial-gradient(ellipse_at_38%_42%,rgba(120,85,35,0.07),transparent_38%)] after:pointer-events-none after:absolute after:right-0 after:top-0 after:h-full after:w-[76px] after:content-[''] after:[clip-path:polygon(100%_0,100%_100%,24%_96%,52%_88%,18%_79%,48%_69%,13%_58%,43%_47%,18%_36%,52%_25%,27%_14%,65%_7%)] after:bg-[linear-gradient(270deg,rgba(70,48,20,0.20)_0%,rgba(255,255,255,0.42)_18%,rgba(255,255,255,0.18)_44%,rgba(80,55,25,0.12)_100%)] after:drop-shadow-[-5px_1px_4px_rgba(65,45,20,0.16)] ${palette.card}`}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute left-1/2 top-[-9px] z-20 h-5 w-5 -translate-x-1/2 rounded-full border border-[#9f2525] bg-[radial-gradient(circle_at_30%_25%,#ffb2a4_0%,#e64b43_30%,#b91f27_70%,#76151b_100%)] shadow-[0_2px_3px_rgba(45,20,10,0.32),inset_0_1px_2px_rgba(255,255,255,0.65),inset_0_-2px_3px_rgba(70,0,0,0.35)]"
                      />
                      <span className={`absolute left-3 top-3 inline-flex max-w-[70%] items-center rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.12em] ${palette.label}`}>
                        {category}
                      </span>
                      <ul className="list-disc space-y-2 pl-4">
                        {categoryNotices.map((notice) => (
                          <li key={notice.id} className="text-[11px] leading-[1.3rem] text-slate-700">
                            <div>
                              <time
                                className="font-semibold tabular-nums text-slate-500"
                                dateTime={new Date(notice.published_at).toISOString()}
                              >
                                {formatNoticeDate(notice.published_at)}
                              </time>
                              <span className="px-1 text-slate-500">-</span>
                              <span className="font-extrabold text-slate-800">{notice.title}</span>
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
                                View details <span aria-hidden="true">↗</span>
                              </a>
                            )}
                          </li>
                        ))}
                      </ul>
                    </article>
                    );
                  })}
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
    </main>
  );
}
