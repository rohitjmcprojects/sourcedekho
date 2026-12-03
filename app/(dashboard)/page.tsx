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

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_#f8f6f2_0%,_#f2efe9_32%,_#eef0f3_100%)] px-0 py-0 text-slate-900">
      <div className="grid w-full items-start gap-5 px-3 py-4 lg:px-5 xl:grid-cols-[280px_minmax(0,1fr)_360px]">
        {/* Left column: Courses stacked vertically */}
        <section className="min-w-0">
          {exams.length ? (
            <div className="flex flex-col gap-4">
              {exams.map((exam) => (
                <Link
                  key={`exam-${exam.id}`}
                  href={`/courses/${toExamSlug(exam.name)}`}
                  className="group relative flex min-h-[130px] w-full items-center justify-center gap-1 rounded-[24px] border border-white/80 bg-white/35 px-2 py-3 shadow-[0_18px_35px_-22px_rgba(15,23,42,0.5)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:drop-shadow-[0_20px_30px_rgba(15,23,42,0.12)]"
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
          {virtualLibraries.length ? (
            <div className="flex flex-col items-start gap-5">
              {virtualLibraries.map((library) => (
                <Link
                  key={`virtual-library-${library.id}`}
                  href={`/virtual-library/${library.slug}`}
                  aria-label={`Open ${library.title}`}
                  className="group relative flex min-h-[230px] w-full max-w-[480px] items-center overflow-hidden rounded-[26px] border border-slate-200 bg-white px-4 py-3 shadow-[0_18px_35px_-22px_rgba(15,23,42,0.35)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:bg-white/75 hover:shadow-[0_22px_38px_-20px_rgba(15,23,42,0.3)] focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
                >
                  <div className="relative z-10 flex h-full w-[42%] shrink-0 items-center justify-center pr-2">
                    <img
                      src={library.image_url || "/vlib.png"}
                      alt="A shared study space for aspirants"
                      className="h-auto w-full max-w-full max-h-[205px] object-contain drop-shadow-[0_10px_14px_rgba(15,23,42,0.12)] transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-center pl-2">
                    <span className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white/85 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.15em] text-emerald-700 shadow-sm">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Study together
                    </span>
                    <h2 className="text-[19px] font-extrabold leading-tight tracking-tight text-slate-800">
                      {library.title}
                    </h2>
                    <p className="mt-2 line-clamp-3 text-xs leading-[1.25rem] text-slate-600">
                      {library.description || "Join fellow aspirants, study at your own pace, and stay motivated together. Your study companions are here."}
                    </p>
                    <span className="mt-3 inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-white/85 px-3.5 py-2 text-[11px] font-bold text-emerald-800 transition group-hover:border-emerald-700 group-hover:bg-emerald-700 group-hover:text-white">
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
        <aside className="min-w-0 xl:sticky xl:top-6">
          <section aria-labelledby="notice-board-heading" className="overflow-hidden rounded-[26px] border border-amber-200/80 bg-white/75 shadow-[0_18px_35px_-25px_rgba(15,23,42,0.35)] backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 bg-gradient-to-r from-amber-50 to-orange-50 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-xl" aria-hidden="true">📢</div>
                <div>
                  <h2 id="notice-board-heading" className="text-lg font-extrabold tracking-tight text-slate-800">Notice Board</h2>
                  </div>
              </div>
              </div>
            <div className="max-h-[min(72vh,760px)] overflow-y-auto px-5 py-1">
              {!noticeBoardAvailable ? (
                <p className="py-4 text-sm text-slate-600">
                  Notice Board setup pending. Run the supplied SQL schema to create the NoticeBoard table.
                </p>
              ) : visibleNotices.length ? (
                <div className="space-y-3">
                  {Array.from(
                    visibleNotices.reduce((groups, notice) => {
                      const category = notice.category?.trim() || "General";
                      const categoryNotices = groups.get(category) ?? [];
                      categoryNotices.push(notice);
                      groups.set(category, categoryNotices);
                      return groups;
                    }, new Map<string, NoticeRow[]>()).entries()
                  ).map(([category, categoryNotices]) => (
                    <section key={category}>
                      <h3 className="mb-0 border-b border-amber-100 pb-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-amber-800">
                        {category}
                        <span className="ml-2 font-semibold text-slate-400">
                          ({categoryNotices.length})
                        </span>
                      </h3>
                      <div className="divide-y divide-slate-200">
                        {categoryNotices.map((notice) => (
                          <article key={notice.id} className="py-1.5 first:pt-1 last:pb-1">
                            <div className="flex items-start gap-2">
                              <span className="mt-[5px] shrink-0 text-xs font-bold text-amber-600" aria-hidden="true">
                                •
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                  <time
                                    className="shrink-0 text-[10px] font-semibold tabular-nums text-slate-400"
                                    dateTime={new Date(notice.published_at).toISOString()}
                                  >
                                    {formatNoticeDate(notice.published_at)}
                                  </time>
                                  <span className="text-[10px] text-slate-400" aria-hidden="true">-</span>
                                  <h4 className="inline text-xs font-bold leading-5 text-slate-800">
                                    {notice.title}
                                  </h4>
                                </div>
                                <p className="mt-0.5 whitespace-pre-line text-[11px] leading-4 text-slate-600">
                                  {notice.message}
                                </p>
                                {notice.link_url && (
                                  <a
                                    href={notice.link_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-teal-700 underline underline-offset-4 hover:text-teal-900"
                                  >
                                    View details <span aria-hidden="true">↗</span>
                                  </a>
                                )}
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-sm text-slate-500">
                  {noticeTab === "latest"
                    ? "No latest notices. Check the Old tab for previous announcements."
                    : "No old notices at the moment."}
                </p>
              )}
            </div>
            {noticeBoardAvailable && (
              <div className="flex justify-end border-t border-amber-100 bg-white/80 px-4 py-3">
                <Link
                  href={noticeTab === "latest" ? "?noticeTab=old" : "?noticeTab=latest"}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-700 underline underline-offset-4 transition hover:text-amber-900"
                >
                  {noticeTab === "latest" ? "Click for old" : "Click for latest"}
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
