import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Eye,
  FileText,
  Filter,
  Flag,
  Home,
  ImagePlus,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Upload,
  User,
  UserCog,
  Users,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { apiRequest } from "../lib/api";
import { removeIssueImages, uploadIssueImage } from "../lib/storage";

type Role = "citizen" | "staff" | "admin";
type Status =
  | "Pending"
  | "Under Review"
  | "In Progress"
  | "Resolved"
  | "Rejected";
type Priority = "Low" | "Medium" | "High" | "Urgent";

const statusLabels: Record<Status, string> = {
  Pending: "รอตรวจสอบ",
  "Under Review": "กำลังตรวจสอบ",
  "In Progress": "กำลังดำเนินการ",
  Resolved: "แก้ไขแล้ว",
  Rejected: "ไม่รับเรื่อง",
};

const priorityLabels: Record<Priority, string> = {
  Low: "ต่ำ",
  Medium: "ปานกลาง",
  High: "สูง",
  Urgent: "เร่งด่วน",
};

type IssueCardData = {
  id: string;
  title: string;
  category: string;
  location: string;
  date: string;
  status: Status;
  priority: Priority;
  image: string;
};

type AnalyticsData = {
  overview: {
    total: number;
    resolved: number;
    pending: number;
    inProgress: number;
    underReview: number;
    rejected: number;
    resolutionRate: number;
    averageResolutionDays: number | null;
  };
  monthlyReports: Array<{ month: string; count: number }>;
  categoryReports: Array<{ name: string; count: number }>;
  staffPerformance: Array<{ id: string; name: string; resolved: number }>;
};

// Only show project assets, legacy local uploads, and images from this Supabase Storage bucket.
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "/api";
const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";

function getIssueImageUrl(value?: string | null): string {
  const fallback = "/assets/community-hero.png";
  if (!value) return fallback;

  // Images shipped with the frontend (public/assets/...)
  if (/^\/assets\/[a-zA-Z0-9_./-]+$/.test(value) && !value.includes("..")) {
    return value;
  }

  // Images uploaded to backend/uploads/issues
  if (/^\/uploads\/issues\/[a-zA-Z0-9._-]+$/.test(value)) {
    return `${API_ORIGIN}${value}`;
  }

  try {
    const parsed = new URL(value);
    if (
      parsed.origin === API_ORIGIN &&
      /^\/uploads\/issues\/[a-zA-Z0-9._-]+$/.test(parsed.pathname)
    ) {
      return parsed.href;
    }
    if (
      SUPABASE_URL &&
      parsed.origin === new URL(SUPABASE_URL).origin &&
      /^\/storage\/v1\/object\/public\/issue-images\/issues\/[A-Za-z0-9_-]+\/[a-f0-9-]+\.(?:jpg|png|webp)$/.test(parsed.pathname)
    ) {
      return parsed.href;
    }
  } catch {
    // Invalid or unsupported URL: use the local fallback below.
  }

  return fallback;
}

const roleNav = {
  citizen: [
    ["แดชบอร์ด", "/citizen/dashboard", LayoutDashboard],
    ["แจ้งปัญหา", "/citizen/issues/create", Plus],
    ["ปัญหาของฉัน", "/citizen/issues", FileText],
    ["การแจ้งเตือน", "/citizen/notifications", Bell],
    ["โปรไฟล์", "/citizen/profile", User],
  ],
  staff: [
    ["แดชบอร์ด", "/staff/dashboard", LayoutDashboard],
    ["งานที่ได้รับมอบหมาย", "/staff/issues", ListChecks],
    ["ประวัติการทำงาน", "/staff/history", ClipboardCheck],
    ["การแจ้งเตือน", "/staff/notifications", Bell],
    ["โปรไฟล์", "/staff/profile", User],
  ],
  admin: [
    ["แดชบอร์ด", "/admin/dashboard", LayoutDashboard],
    ["จัดการปัญหา", "/admin/issues", FileText],
    ["จัดการผู้ใช้", "/admin/users", Users],
    ["จัดการเจ้าหน้าที่", "/admin/staff", UserCog],
    ["หมวดหมู่", "/admin/categories", Filter],
    ["การวิเคราะห์", "/admin/analytics", BarChart3],
    ["บันทึกกิจกรรม", "/admin/logs", Activity],
    ["โปรไฟล์", "/admin/profile", User],
  ],
} as const;

const pageTitles: Record<string, string> = {
  "/citizen/dashboard": "แดชบอร์ด",
  "/citizen/issues/create": "แจ้งปัญหา",
  "/citizen/issues": "รายการแจ้งของฉัน",
  "/citizen/notifications": "การแจ้งเตือน",
  "/citizen/profile": "โปรไฟล์ของฉัน",
  "/staff/dashboard": "แดชบอร์ดเจ้าหน้าที่",
  "/staff/issues": "งานที่ได้รับมอบหมาย",
  "/staff/history": "ประวัติการทำงาน",
  "/staff/notifications": "การแจ้งเตือน",
  "/staff/profile": "โปรไฟล์เจ้าหน้าที่",
  "/admin/dashboard": "แดชบอร์ดผู้ดูแล",
  "/admin/issues": "จัดการปัญหา",
  "/admin/users": "จัดการผู้ใช้",
  "/admin/staff": "จัดการเจ้าหน้าที่",
  "/admin/categories": "จัดการหมวดหมู่",
  "/admin/analytics": "การวิเคราะห์",
  "/admin/logs": "บันทึกกิจกรรม",
  "/admin/profile": "โปรไฟล์ผู้ดูแล",
};

function Logo({ light = false, to = "/" }: { light?: boolean; to?: string }) {
  return (
    <Link to={to} className={`logo ${light ? "logo-light" : ""}`}>
      <span className="logo-mark">
        <Wrench size={19} />
      </span>
      <span>
        FixMy<span>Community</span>
      </span>
    </Link>
  );
}

function Button({
  children,
  variant = "primary",
  icon,
  onClick,
  type = "button",
  disabled = false,
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  icon?: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`btn btn-${variant}`}
    >
      {icon}
      {children}
    </button>
  );
}

function StatusBadge({ value }: { value: Status }) {
  return (
    <span className={`badge status-${value.toLowerCase().replace(" ", "-")}`}>
      <span />
      {statusLabels[value]}
    </span>
  );
}
function PriorityBadge({ value }: { value: Priority }) {
  return (
    <span className={`priority priority-${value.toLowerCase()}`}>
      <Flag size={12} />
      {priorityLabels[value]}
    </span>
  );
}


function PublicHeader() {
  const [open, setOpen] = useState(false);
  const [userRole, setUserRole] = useState<Role | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("fmc_token");

    if (!token) {
      setUserRole(null);
      setCheckingAuth(false);
      return;
    }

    apiRequest<{ user: { role: string } }>("/auth/me")
      .then(({ user }) => {
        const role =
          user.role === "ADMIN"
            ? "admin"
            : user.role === "STAFF"
              ? "staff"
              : "citizen";

        setUserRole(role);
      })
      .catch(() => {
        // ไม่ลบ Token ตรงนี้ เพื่อไม่ให้การกลับหน้าแรก
        // ทำให้ผู้ใช้หลุดจากระบบโดยไม่จำเป็น
        setUserRole(null);
      })
      .finally(() => {
        setCheckingAuth(false);
      });
  }, []);

  const dashboardPath = userRole
    ? `/${userRole}/dashboard`
    : "/login";

  return (
    <header className="public-header">
      <div className="public-nav">
        <Logo />

        <button
          className="mobile-menu"
          onClick={() => setOpen(!open)}
        >
          <Menu />
        </button>

        <nav className={open ? "nav-open" : ""}>
          <Link to="/">หน้าหลัก</Link>
          <Link to="/issues">ดูปัญหาชุมชน</Link>
          <a href="/#how">ขั้นตอนการทำงาน</a>
          <a href="/#impact">เกี่ยวกับเรา</a>
        </nav>

        <div className="nav-actions">
          {!checkingAuth && userRole ? (
            <Link
              className="btn btn-primary"
              to={dashboardPath}
            >
              <LayoutDashboard size={17} />
              ไปที่ Dashboard
            </Link>
          ) : !checkingAuth ? (
            <>
              <Link className="btn btn-ghost" to="/login">
                เข้าสู่ระบบ
              </Link>

              <Link className="btn btn-primary" to="/register">
                สร้างบัญชี
              </Link>
            </>
          ) : (
            <span className="muted">กำลังตรวจสอบบัญชี...</span>
          )}
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer>
      <div className="footer-grid">
        <div>
          <Logo light />
          <p>
            เชื่อมโยงคนในชุมชนกับทีมท้องถิ่น
            เพื่อสร้างพื้นที่ที่ปลอดภัยและน่าอยู่ร่วมกัน
          </p>
        </div>
        <div>
          <strong>แพลตฟอร์ม</strong>
          <Link to="/issues">ดูปัญหาชุมชน</Link>
          <Link to="/register">สร้างบัญชี</Link>
          <a href="/#how">ขั้นตอนการทำงาน</a>
        </div>
        <div>
          <strong>ข้อมูลระบบ</strong>
          <span>รายงานและความคืบหน้าบันทึกในฐานข้อมูล</span>
          <span>รูปภาพจัดเก็บผ่าน Supabase Storage</span>
        </div>
      </div>
      <div className="footer-bottom">
        © {new Date().getFullYear()} FixMyCommunity เพื่อชุมชนที่น่าอยู่ยิ่งขึ้น
        <span>สถิติทั้งหมดคำนวณจากรายงานที่บันทึกในระบบ</span>
      </div>
    </footer>
  );
}

function HomePage() {
  const [latestIssues, setLatestIssues] = useState<IssueCardData[]>([]);
  const [loadingLatest, setLoadingLatest] = useState(true);
  const [latestError, setLatestError] = useState("");
  const [summary, setSummary] = useState<{
    total: number;
    resolved: number;
    inProgress: number;
    pending: number;
    categoryCount: number;
  } | null>(null);
  const [summaryError, setSummaryError] = useState("");

  // Fetch latest issues from database
  useEffect(() => {
    apiRequest<{ summary: NonNullable<typeof summary> }>("/issues/summary")
      .then(({ summary: current }) => setSummary(current))
      .catch((error) =>
        setSummaryError(
          error instanceof Error ? error.message : "ไม่สามารถโหลดสถิติได้",
        ),
      );

    apiRequest<{ issues: any[] }>("/issues")
      .then(({ issues: items }) => {
        const mapped: IssueCardData[] = items.slice(0, 3).map((x) => ({
          id: x.referenceNo,
          title: x.title,
          category: x.category?.name || "ทั่วไป",
          location: x.location,
          date: new Date(x.createdAt).toLocaleDateString("th-TH"),
          status:
            (
              {
                PENDING: "Pending",
                UNDER_REVIEW: "Under Review",
                IN_PROGRESS: "In Progress",
                RESOLVED: "Resolved",
                REJECTED: "Rejected",
              } as Record<string, Status>
            )[x.status] || "Pending",
          priority:
            (
              {
                LOW: "Low",
                MEDIUM: "Medium",
                HIGH: "High",
                URGENT: "Urgent",
              } as Record<string, Priority>
            )[x.priority] || "Medium",
          image: getIssueImageUrl(x.images?.[0]?.url),
        }));

        setLatestIssues(mapped);
      })
      .catch((error) => {
        setLatestError(
          error instanceof Error
            ? error.message
            : "ไม่สามารถโหลดรายการปัญหาได้",
        );
      })
      .finally(() => setLoadingLatest(false));
  }, []);

  return (
    <div>
      <PublicHeader />

      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <Zap size={14} /> ทุกการแจ้งปัญหา สร้างการเปลี่ยนแปลง
            </div>

            <h1>
              ร่วมสร้างชุมชนของคุณ <span>ให้น่าอยู่ไปด้วยกัน</span>
            </h1>

            <p>
              แจ้งปัญหาในพื้นที่ ติดตามความคืบหน้า
              และร่วมสร้างชุมชนที่ดีขึ้นสำหรับทุกคน
            </p>

            <div className="hero-buttons">
              <Link
                className="btn btn-primary btn-lg"
                to="/citizen/issues/create"
              >
                <Plus size={18} /> แจ้งปัญหา
              </Link>

              <Link className="btn btn-secondary btn-lg" to="/issues">
                สำรวจปัญหา <ChevronRight size={18} />
              </Link>
            </div>

            <div className="hero-trust">
              <p>ติดตามรายงานและความคืบหน้าจากข้อมูลในระบบจริง</p>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-pill">
              <CheckCircle2 /> แก้ไขแล้ว {summary?.resolved.toLocaleString("th-TH") ?? "—"} ปัญหา
            </div>

            <img
              src="/assets/community-hero.png"
              alt="เพื่อนบ้านร่วมกันพัฒนาชุมชน"
            />
          </div>
        </section>

        <section className="stats-strip">
          {[
            [summary?.total, "รายงานทั้งหมด"],
            [summary?.resolved, "แก้ไขแล้ว"],
            [summary?.inProgress, "กำลังดำเนินการ"],
            [summary?.categoryCount, "หมวดหมู่"],
          ].map(([v, l]) => (
            <div key={l}>
              <strong>{v === undefined ? "—" : v.toLocaleString("th-TH")}</strong>
              <span>{l}</span>
            </div>
          ))}
        </section>
        {summaryError && (
          <p role="alert" className="form-error public-inner">
            โหลดสถิติไม่สำเร็จ: {summaryError}
          </p>
        )}

        <section className="section">
          <SectionHeading
            eyebrow="ความเคลื่อนไหวใกล้คุณ"
            title="ปัญหาล่าสุดในชุมชน"
            text="ดูปัญหาที่เพื่อนบ้านแจ้งและติดตามความคืบหน้า"
            action={
              <Link to="/issues">
                ดูปัญหาทั้งหมด <ChevronRight size={16} />
              </Link>
            }
          />

          {loadingLatest && (
            <p className="muted">กำลังโหลดรายการปัญหาล่าสุด...</p>
          )}

          {latestError && (
            <p role="alert" className="form-error">
              {latestError}
            </p>
          )}

          {!loadingLatest && !latestError && latestIssues.length > 0 && (
            <div className="issue-grid">
              {latestIssues.map((issue) => (
                <IssueCard key={issue.id} issue={issue} />
              ))}
            </div>
          )}

          {!loadingLatest && !latestError && latestIssues.length === 0 && (
            <p className="muted">ยังไม่มีรายงานปัญหาในขณะนี้</p>
          )}
        </section>

        <section className="section how" id="how">
          <SectionHeading
            centered
            eyebrow="เรียบง่ายและโปร่งใส"
            title="ตั้งแต่แจ้งปัญหาจนถึงการแก้ไข"
            text="กระบวนการที่ชัดเจน ช่วยให้ทุกคนรับรู้ความคืบหน้าในทุกขั้นตอน"
          />

          <div className="steps">
            {[
              [
                Camera,
                "แจ้งปัญหา",
                "ระบุรายละเอียด สถานที่ และรูปภาพได้ภายในไม่กี่นาที",
              ],
              [
                ClipboardCheck,
                "เจ้าหน้าที่ตรวจสอบ",
                "ทีมที่เกี่ยวข้องจะตรวจสอบและจัดลำดับความสำคัญ",
              ],
              [
                CheckCircle2,
                "ติดตามการแก้ไข",
                "รับการแจ้งเตือนและดูผลลัพธ์เมื่องานเสร็จสิ้น",
              ],
            ].map(([Icon, t, d], i) => (
              <div className="step" key={String(t)}>
                <span className="step-num">0{i + 1}</span>
                <div className="step-icon">
                  <Icon size={25} />
                </div>
                <h3>{t as string}</h3>
                <p>{d as string}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="impact" id="impact">
          <div>
            <span className="eyebrow light">ข้อมูลจากระบบ</span>
            <h2>ติดตามสถานะรายงานของชุมชน</h2>
            <p>
              สรุปจำนวนรายงานและหมวดหมู่จากข้อมูลที่บันทึกในระบบ
            </p>
            <Link className="btn btn-white" to="/issues">
              ดูรายงานทั้งหมด <ChevronRight size={17} />
            </Link>
          </div>

          <div className="impact-grid">
            {[
              [summary?.total, "รายงานทั้งหมด"],
              [summary?.pending, "รอตรวจสอบ"],
              [summary?.inProgress, "กำลังดำเนินการ"],
              [summary?.resolved, "แก้ไขแล้ว"],
            ].map(([v, l]) => (
              <div key={l}>
                <strong>{v === undefined ? "—" : v.toLocaleString("th-TH")}</strong>
                <span>{l}</span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  text,
  action,
  centered = false,
}: {
  eyebrow: string;
  title: string;
  text: string;
  action?: ReactNode;
  centered?: boolean;
}) {
  return (
    <div className={`section-head ${centered ? "centered" : ""}`}>
      <div>
        <span className="section-label">{eyebrow}</span>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      {action && <div className="section-action">{action}</div>}
    </div>
  );
}

function IssueCard({ issue }: { issue: IssueCardData }) {
  return (
    <article className="issue-card">
      <Link to={`/issues/${issue.id}`} className="issue-image">
        <img src={getIssueImageUrl(issue.image)} alt="รูปภาพประกอบปัญหา" />
        <StatusBadge value={issue.status} />
      </Link>
      <div className="issue-body">
        <div className="card-meta">
          <span>{issue.category}</span>
          <PriorityBadge value={issue.priority} />
        </div>
        <h3>
          <Link to={`/issues/${issue.id}`}>{issue.title}</Link>
        </h3>
        <div className="issue-details">
          <span>
            <MapPin /> {issue.location}
          </span>
          <span>
            <CalendarDays /> {issue.date}
          </span>
        </div>
        <Link className="card-link" to={`/issues/${issue.id}`}>
          ดูรายละเอียด <ChevronRight size={16} />
        </Link>
      </div>
    </article>
  );
}

function AuthPage({ register = false }: { register?: boolean }) {
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
  });
  const change = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (register && form.password !== form.confirm) {
      setError("รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }
    setBusy(true);
    try {
      const result = await apiRequest<{
        token: string;
        user: { id: string; role: string };
      }>("/auth/" + (register ? "register" : "login"), {
        method: "POST",
        body: JSON.stringify(
          register
            ? {
                fullName: form.fullName,
                email: form.email,
                phone: form.phone || undefined,
                password: form.password,
              }
            : { email: form.email, password: form.password },
        ),
      });
      localStorage.setItem("fmc_token", result.token);
      const route =
        result.user.role === "ADMIN"
          ? "/admin/dashboard"
          : result.user.role === "STAFF"
            ? "/staff/dashboard"
            : "/citizen/dashboard";
      navigate(route);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถเข้าสู่ระบบได้");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="auth-page">
      <div className="auth-panel">
        <Logo />
        <div className="auth-box">
          <div className="auth-title">
            <span>{register ? "เข้าร่วมชุมชน" : "ยินดีต้อนรับกลับ"}</span>
            <h1>
              {register ? "สร้างบัญชีของคุณ" : "เข้าสู่ระบบ FixMyCommunity"}
            </h1>
            <p>
              {register
                ? "เริ่มสร้างการเปลี่ยนแปลงที่ดีในชุมชนของคุณ"
                : "กลับมาร่วมทำให้ชุมชนน่าอยู่ยิ่งขึ้น"}
            </p>
          </div>
          <form onSubmit={submit}>
            {register && (
              <label className="field">
                <span>
                  ชื่อ-นามสกุล<em>*</em>
                </span>
                <div className="input-wrap">
                  <User />
                  <input
                    required
                    minLength={2}
                    value={form.fullName}
                    onChange={(e) => change("fullName", e.target.value)}
                    placeholder="ชื่อ-นามสกุล"
                  />
                </div>
              </label>
            )}
            <label className="field">
              <span>
                อีเมล<em>*</em>
              </span>
              <div className="input-wrap">
                <Mail />
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => change("email", e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
            </label>
            {register && (
              <label className="field">
                <span>เบอร์โทรศัพท์</span>
                <div className="input-wrap">
                  <Phone />
                  <input
                    value={form.phone}
                    onChange={(e) => change("phone", e.target.value)}
                    placeholder="เบอร์โทรศัพท์"
                  />
                </div>
              </label>
            )}
            <label className="field">
              <span>
                รหัสผ่าน<em>*</em>
              </span>
              <div className="input-wrap">
                <LockKeyhole />
                <input
                  required
                  minLength={8}
                  type={show ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => change("password", e.target.value)}
                  placeholder="อย่างน้อย 8 ตัวอักษร"
                />
                <button type="button" onClick={() => setShow(!show)}>
                  <Eye />
                </button>
              </div>
            </label>
            {register && (
              <label className="field">
                <span>
                  ยืนยันรหัสผ่าน<em>*</em>
                </span>
                <div className="input-wrap">
                  <LockKeyhole />
                  <input
                    required
                    minLength={8}
                    type="password"
                    value={form.confirm}
                    onChange={(e) => change("confirm", e.target.value)}
                    placeholder="กรอกรหัสผ่านอีกครั้ง"
                  />
                </div>
              </label>
            )}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy
                ? "กำลังดำเนินการ..."
                : register
                  ? "สร้างบัญชี"
                  : "เข้าสู่ระบบ"}
            </Button>
          </form>
          <p className="auth-switch">
            {register ? "มีบัญชีอยู่แล้ว?" : "ยังไม่มีบัญชี?"}{" "}
            <Link to={register ? "/login" : "/register"}>
              {register ? "เข้าสู่ระบบ" : "สร้างบัญชี"}
            </Link>
          </p>
        </div>
        <span className="auth-legal">© 2025 FixMyCommunity</span>
      </div>
      <div className="auth-art">
        <div className="auth-quote">
          <div className="quote-icon">
            <Building2 />
          </div>
          <h2>แจ้งปัญหา ติดตามความคืบหน้า</h2>
          <p>แพลตฟอร์มสำหรับบันทึกปัญหาในพื้นที่และประสานงานกับเจ้าหน้าที่</p>
        </div>
        <img src="/assets/community-hero.png" alt="อาสาสมัครชุมชน" />
      </div>
    </div>
  );
}

function IssuesPage() {
  const [items, setItems] = useState<any[]>([]);
  const [query, setQuery] = useState(
    () => new URLSearchParams(window.location.search).get("q") || "",
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    apiRequest<{ issues: any[] }>("/issues")
      .then((r) => setItems(r.issues))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  const visible = items.filter((x) =>
    `${x.title} ${x.description} ${x.location} ${x.referenceNo}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const mapped = visible.map((x) => ({
    id: x.referenceNo,
    title: x.title,
    category: x.category?.name || "ทั่วไป",
    location: x.location,
    date: new Date(x.createdAt).toLocaleDateString("th-TH"),
    status:
      (
        {
          PENDING: "Pending",
          UNDER_REVIEW: "Under Review",
          IN_PROGRESS: "In Progress",
          RESOLVED: "Resolved",
          REJECTED: "Rejected",
        } as any
      )[x.status] || "Pending",
    priority: x.priority?.[0] + x.priority?.slice(1).toLowerCase() || "Medium",
    image: getIssueImageUrl(x.images?.[0]?.url),
  }));
  return (
    <>
      <PublicHeader />
      <main className="public-inner">
        <div className="public-title">
          <span className="section-label">อัปเดตจากชุมชน</span>
          <h1>ปัญหาในชุมชน</h1>
          <p>สำรวจปัญหาที่แจ้ง ติดตามความคืบหน้า และดูการเปลี่ยนแปลงในชุมชน</p>
        </div>
        <div className="filter-bar">
          <label className="search-box">
            <Search />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาจากหัวข้อหรือคำสำคัญ..."
            />
          </label>
        </div>
        <div className="results-head">
          <b>
            {loading
              ? "กำลังโหลดรายงาน..."
              : `พบรายงาน ${visible.length} รายการ`}
          </b>
          <span>ข้อมูลจากระบบ FixMyCommunity</span>
        </div>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        {!loading && !error && (
          <div className="issue-grid issue-grid-4">
            {mapped.map((x: any) => (
              <IssueCard key={x.id} issue={x} />
            ))}
          </div>
        )}
        {!loading && !error && !mapped.length && (
          <p className="muted">ยังไม่มีรายงานที่ตรงกับคำค้นหา</p>
        )}
      </main>
      <Footer />
    </>
  );
}
function IssueDetail({ dashboard = false, role = "citizen" as Role }) {
  const { pathname } = useLocation();
  const id = pathname.split("/").filter(Boolean).pop();
  const [remote, setRemote] = useState<any>(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setRemote(null);
    setLoadError("");
    setLoading(true);
    if (!id) {
      setLoadError("ไม่พบเลขที่รายงาน");
      setLoading(false);
      return;
    }
    apiRequest<{ issue: any }>(`/issues/${id}`)
      .then((r) => setRemote(r.issue))
      .catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false));
  }, [id]);
  if (!remote) {
    const content = (
      <p role={loadError ? "alert" : "status"} className={loadError ? "form-error" : "muted"}>
        {loadError || (loading ? "กำลังโหลดรายละเอียดรายงาน..." : "ไม่พบรายงานนี้")}
      </p>
    );
    return dashboard ? content : (
      <>
        <PublicHeader />
        <main className="public-inner">{content}</main>
        <Footer />
      </>
    );
  }
  const issue = {
    id: remote.referenceNo,
    title: remote.title,
    category: remote.category?.name || "ทั่วไป",
    location: remote.location,
    date: new Date(remote.createdAt).toLocaleDateString("th-TH"),
    status: ({
      PENDING: "Pending",
      UNDER_REVIEW: "Under Review",
      IN_PROGRESS: "In Progress",
      RESOLVED: "Resolved",
      REJECTED: "Rejected",
    } as Record<string, Status>)[remote.status] || "Pending",
    priority: ({
      LOW: "Low",
      MEDIUM: "Medium",
      HIGH: "High",
      URGENT: "Urgent",
    } as Record<string, Priority>)[remote.priority] || "Medium",
  };
  const refreshIssue = async () => {
    const result = await apiRequest<{ issue: any }>(`/issues/${id}`);
    setRemote(result.issue);
  };
  const body = (
    <div className="detail-page">
      <div className="detail-back">
        <Link to={dashboard ? `/${role}/issues` : "/issues"}>
          <ArrowLeft /> กลับไปยัง{dashboard ? "รายการแจ้ง" : "ปัญหาชุมชน"}
        </Link>
      </div>
      <div className="detail-head">
        <div>
          <div className="card-meta">
            <span>{issue.category}</span>
            <PriorityBadge value={issue.priority} />
          </div>
          <h1>{issue.title}</h1>
          <p>
            {issue.id} · แจ้งเมื่อ {issue.date}
          </p>
        </div>
        <StatusBadge value={issue.status} />
      </div>
      <div className="detail-grid">
        <div className="detail-main">
          <div className="gallery">
            {remote?.images?.length ? (
              remote.images.map((img: any, index: number) => (
                <img
                  key={img.id || index}
                  src={getIssueImageUrl(img.url)}
                  alt={`รูปภาพประกอบปัญหา ${index + 1}`}
                />
              ))
            ) : (
              <img
                src={getIssueImageUrl()}
                alt="รูปภาพประกอบปัญหา"
              />
            )}
          </div>
          <Card title="รายละเอียดปัญหา">
            <p>
              {remote?.description || "พบรายละเอียดของปัญหาตามรายงานที่แจ้งไว้"}
            </p>
            <div className="info-pills">
              <span>
                <MapPin /> {remote?.location || issue.location}
              </span>
              <span>
                <CalendarDays />{" "}
                {remote?.createdAt
                  ? new Date(remote.createdAt).toLocaleString("th-TH")
                  : "วันที่แจ้งตามระบบ"}
              </span>
            </div>
          </Card>
          {role === "staff" && (
            <StaffWorkPanel
              issueId={remote.id}
              initialStatus={remote.status}
              onUpdated={refreshIssue}
            />
          )}
          <Card title="ข้อมูลการติดตาม">
            {remote.updates?.length ? (
              <div className="activity-list">
                {remote.updates.map((update: any) => (
                  <div key={update.id}>
                    <span className="activity-dot">
                      <Activity />
                    </span>
                    <div>
                      <b>
                        {update.status
                          ? statusLabels[
                              ({
                                PENDING: "Pending",
                                UNDER_REVIEW: "Under Review",
                                IN_PROGRESS: "In Progress",
                                RESOLVED: "Resolved",
                                REJECTED: "Rejected",
                              } as Record<string, Status>)[update.status]
                            ]
                          : "บันทึกความคืบหน้า"}
                      </b>
                      <p>{update.note}</p>
                      <small>
                        {update.author?.fullName || "เจ้าหน้าที่"} ·{" "}
                        {new Date(update.createdAt).toLocaleString("th-TH")}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">ยังไม่มีบันทึกความคืบหน้า</p>
            )}
          </Card>
        </div>
        <aside>
          <Card title="ความคืบหน้าการแก้ไข">
            <Timeline status={issue.status} />
          </Card>
          <Card title={dashboard ? "รายละเอียดการแจ้ง" : "ผู้แจ้ง"}>
            {dashboard ? (
              <>
                <Info
                  label="ผู้แจ้ง"
                  value={remote?.reporter?.fullName || "ไม่ระบุ"}
                />
                <Info label="หมวดหมู่" value={issue.category} />
                <Info label="พื้นที่" value={issue.location} />
                <Info
                  label="มอบหมายให้"
                  value={remote?.assignee?.fullName || "ยังไม่มอบหมาย"}
                />
              </>
            ) : (
              <div className="reporter">
                <span className="avatar lg">
                  {(remote?.reporter?.fullName || "U")
                    .split(" ")
                    .map((x: string) => x[0])
                    .join("")
                    .slice(0, 2)}
                </span>
                <div>
                  <b>{remote?.reporter?.fullName || "สมาชิกชุมชน"}</b>
                  <small>ผู้แจ้งปัญหา</small>
                </div>
              </div>
            )}
          </Card>
          {role === "admin" && (
            <AdminIssueActions
              issueId={remote.id}
              initialStatus={remote.status}
              initialAssigneeId={remote.assigneeId || ""}
              onUpdated={refreshIssue}
            />
          )}{" "}
        </aside>
      </div>
    </div>
  );
  return (
    <>
      {dashboard ? (
        body
      ) : (
        <>
          <PublicHeader />
          <main className="public-inner">{body}</main>
          <Footer />
        </>
      )}
    </>
  );
}

function AdminIssueActions({
  issueId,
  initialStatus,
  initialAssigneeId,
  onUpdated,
}: {
  issueId: string;
  initialStatus: string;
  initialAssigneeId: string;
  onUpdated: () => Promise<void>;
}) {
  const [staff, setStaff] = useState<any[]>([]);
  const [assigneeId, setAssigneeId] = useState(initialAssigneeId);
  const [status, setStatus] = useState(initialStatus);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    apiRequest<{ users: any[] }>("/admin/users")
      .then((r) =>
        setStaff(r.users.filter((u) => u.role === "STAFF" && u.isActive)),
      )
      .catch((e) => setError(e.message));
  }, []);
  const assign = async () => {
    try {
      await apiRequest(`/issues/${issueId}/assign`, {
        method: "PATCH",
        body: JSON.stringify({ assigneeId }),
      });
      await onUpdated();
      setMessage("มอบหมายเจ้าหน้าที่แล้ว");
    } catch (e) {
      setError(e instanceof Error ? e.message : "มอบหมายไม่สำเร็จ");
    }
  };
  const update = async () => {
    try {
      await apiRequest(`/issues/${issueId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, note: "อัปเดตโดยผู้ดูแลระบบ" }),
      });
      await onUpdated();
      setMessage("อัปเดตสถานะแล้ว");
    } catch (e) {
      setError(e instanceof Error ? e.message : "อัปเดตไม่สำเร็จ");
    }
  };
  return (
    <Card title="การดำเนินการของผู้ดูแล">
      <div className="stack">
        <label className="field">
          <span>มอบหมายเจ้าหน้าที่</span>
          <div className="select-wrap">
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
            >
              <option value="">เลือกเจ้าหน้าที่</option>
              {staff.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
            <ChevronDown />
          </div>
        </label>
        <Button
          icon={<UserCog />}
          disabled={!assigneeId || !issueId}
          onClick={assign}
        >
          มอบหมายเจ้าหน้าที่
        </Button>
        <label className="field">
          <span>สถานะ</span>
          <div className="select-wrap">
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="UNDER_REVIEW">กำลังตรวจสอบ</option>
              <option value="IN_PROGRESS">กำลังดำเนินการ</option>
              <option value="RESOLVED">แก้ไขแล้ว</option>
              <option value="REJECTED">ไม่รับเรื่อง</option>
            </select>
            <ChevronDown />
          </div>
        </label>
        <Button variant="secondary" disabled={!issueId} onClick={update}>
          บันทึกสถานะ
        </Button>
      </div>
      {message && <p className="form-success">{message}</p>}
      {error && <p className="form-error">{error}</p>}
    </Card>
  );
}

function Timeline({ status }: { status: Status }) {
  const steps = [
    "ส่งรายงานแล้ว",
    "กำลังตรวจสอบ",
    "กำลังดำเนินงาน",
    "แก้ไขแล้ว",
  ];
  const current = (
    {
      Pending: 0,
      "Under Review": 1,
      "In Progress": 2,
      Resolved: 3,
      Rejected: 1,
    } as Record<Status, number>
  )[status];
  return (
    <div className="timeline">
      {steps.map((x, i) => (
        <div className={`timeline-item ${i <= current ? "done" : ""}`} key={x}>
          <span>{i <= current ? <Check size={14} /> : i + 1}</span>
          <div>
            <b>{x}</b>
            <small>
              {i === 0
                ? "ส่งรายงานแล้ว"
                : i === current
                  ? "สถานะปัจจุบัน"
                  : "รอดำเนินการ"}
            </small>
          </div>
        </div>
      ))}
    </div>
  );
}

function useCurrentUserName() {
  const [userName, setUserName] = useState("บัญชีผู้ใช้");

  useEffect(() => {
    apiRequest<{ user: { fullName?: string } }>("/auth/me")
      .then(({ user }) => {
        if (user.fullName?.trim()) {
          setUserName(user.fullName.trim());
        }
      })
      .catch(() => {
        console.error("ไม่สามารถโหลดข้อมูลผู้ใช้ได้");
      });
  }, []);

  return userName;
}

function getUserInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "U"
  );
}

function DashboardLayout({
  role,
  children,
}: {
  role: Role;
  children: ReactNode;
}) {
  const loc = useLocation();
  const [mobile, setMobile] = useState(false);
  const [profile, setProfile] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationError, setNotificationError] = useState("");

  const person = useCurrentUserName();
  const initials = getUserInitials(person);

  useEffect(() => {
    setNotificationError("");
    apiRequest<{ notifications: any[] }>("/notifications")
      .then(({ notifications }) =>
        setUnreadCount(notifications.filter((item) => !item.isRead).length),
      )
      .catch((e) => {
        setUnreadCount(0);
        setNotificationError(
          e instanceof Error ? e.message : "โหลดการแจ้งเตือนไม่สำเร็จ",
        );
      });
  }, [loc.pathname]);

  const title =
    Object.entries(pageTitles).find(([k]) => loc.pathname === k)?.[1] ||
    (loc.pathname.includes("/issues/") ? "รายละเอียดปัญหา" : "แดชบอร์ด");
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? "sidebar-open" : ""}`}>
        <div className="side-logo">
          <Logo light to="/" />
          <button onClick={() => setMobile(false)}>
            <X />
          </button>
        </div>
        <div className="workspace">
          <span className="avatar">
            {initials}
          </span>
          <div>
            <b>{person}</b>
            <small>
              {role === "admin"
                ? "ผู้ดูแลระบบ"
                : role === "staff"
                  ? "เจ้าหน้าที่ซ่อมบำรุง"
                  : "บัญชีประชาชน"}
            </small>
          </div>
        </div>
        <nav>
          <Link to="/" className={loc.pathname === "/" ? "active" : ""}>
            <Home size={19} />
            <span>หน้าแรก</span>
          </Link>

          {roleNav[role].map(([label, path, Icon]) => (
            <Link
              key={path}
              to={path}
              className={loc.pathname === path ? "active" : ""}
            >
              <Icon size={19} />
              <span>{label}</span>
              {label === "การแจ้งเตือน" && unreadCount > 0 && (
                <i>{unreadCount > 99 ? "99+" : unreadCount}</i>
              )}
            </Link>
          ))}
        </nav>
        <div className="side-help">
          <Lightbulb />
          <b>ต้องการความช่วยเหลือ?</b>
          <p>ติดต่อผู้ดูแลระบบของหน่วยงานเพื่อขอความช่วยเหลือ</p>
        </div>
        <button
          className="logout"
          onClick={() => {
            localStorage.removeItem("fmc_token");
            window.location.href = "/login";
          }}
        >
          <LogOut />
          ออกจากระบบ
        </button>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setMobile(true)}>
            <Menu />
          </button>
          <div className="topbar-title">
            <small>
              พื้นที่ทำงาน /{" "}
              {role === "admin"
                ? "ผู้ดูแล"
                : role === "staff"
                  ? "เจ้าหน้าที่"
                  : "ประชาชน"}
            </small>
            <h2>{title}</h2>
            {notificationError && (
              <small role="alert" className="form-error">{notificationError}</small>
            )}
          </div>
          <div className="top-actions">
            <div className="top-search">
              <Search />
              <input
                placeholder="ค้นหาทุกอย่าง..."
                onKeyDown={(e) => {
                  if (e.key === "Enter")
                    window.location.href =
                      "/issues?q=" +
                      encodeURIComponent((e.target as HTMLInputElement).value);
                }}
              />
              <kbd>⌘ K</kbd>
            </div>
            <Link className="notify" to={`/${role}/notifications`}>
              <Bell />
              {unreadCount > 0 && (
                <i>{unreadCount > 99 ? "99+" : unreadCount}</i>
              )}
            </Link>
            <div className="profile-menu">
              <button onClick={() => setProfile(!profile)}>
                <span className="avatar">
                  {initials}
                </span>
                <div>
                  <b>{person}</b>
                  <small>
                    {role === "admin"
                      ? "ผู้ดูแล"
                      : role === "staff"
                        ? "เจ้าหน้าที่"
                        : "ประชาชน"}
                  </small>
                </div>
                <ChevronDown />
              </button>
              {profile && (
                <div className="dropdown">
                  <Link to={`/${role}/profile`}>
                    <User />
                    โปรไฟล์ของฉัน
                  </Link>
                  <Link to={`/${role}/profile`}>
                    <Settings />
                    การตั้งค่า
                  </Link>
                  <button
                    onClick={() => {
                      localStorage.removeItem("fmc_token");
                      window.location.href = "/login";
                    }}
                  >
                    <LogOut />
                    ออกจากระบบ
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="dashboard-content">{children}</main>
      </div>
      {mobile && <div className="overlay" onClick={() => setMobile(false)} />}
    </div>
  );
}

function Dashboard({ role }: { role: Role }) {
  const name =
    role === "admin" ? "ผู้ดูแล" : role === "staff" ? "เจ้าหน้าที่" : "ประชาชน";
  const [stats, setStats] = useState<any[]>([]);
  const [statsError, setStatsError] = useState("");
  useEffect(() => {
    setStatsError("");
    if (role === "admin") {
      apiRequest<{ overview: any }>("/admin/overview")
        .then(({ overview: o }) =>
          setStats([
            [
              "ปัญหาทั้งหมด",
              String(o.issues),
              "ข้อมูลปัจจุบัน",
              FileText,
              "blue",
            ],
            ["รอตรวจสอบ", String(o.pending), "ต้องตรวจสอบ", Clock3, "amber"],
            [
              "แก้ไขแล้ว",
              String(o.resolved),
              "ข้อมูลปัจจุบัน",
              CheckCircle2,
              "green",
            ],
            [
              "ผู้ใช้ทั้งหมด",
              String(o.totalUsers),
              "บัญชีในระบบ",
              Users,
              "cyan",
            ],
            [
              "เจ้าหน้าที่ที่ปฏิบัติงาน",
              String(o.staff),
              "บัญชีที่ใช้งาน",
              UserCog,
              "blue",
            ],
          ]),
        )
        .catch((error) =>
          setStatsError(error instanceof Error ? error.message : "โหลดสถิติไม่สำเร็จ"),
        );
    } else {
      apiRequest<{ issues: any[] }>(
        `/issues${role === "staff" ? "?assigned=true" : "?mine=true"}`,
      )
        .then(({ issues: items }) => {
          const count = (s: string) =>
            items.filter((x) => x.status === s).length;
          setStats([
            [
              "รายงานทั้งหมด",
              String(items.length),
              "รายการของคุณ",
              FileText,
              "blue",
            ],
            [
              "รอตรวจสอบ",
              String(count("PENDING")),
              "รอดำเนินการ",
              Clock3,
              "amber",
            ],
            [
              "กำลังดำเนินการ",
              String(count("IN_PROGRESS")),
              "อยู่ระหว่างแก้ไข",
              Wrench,
              "purple",
            ],
            [
              "แก้ไขแล้ว",
              String(count("RESOLVED")),
              "เสร็จสิ้น",
              CheckCircle2,
              "green",
            ],
          ]);
        })
        .catch((error) =>
          setStatsError(error instanceof Error ? error.message : "โหลดสถิติไม่สำเร็จ"),
        );
    }
  }, [role]);
  return (
    <DashboardLayout role={role}>
      <div className="welcome">
        <div>
          <p>
            {new Date().toLocaleDateString("th-TH", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <h1>ยินดีต้อนรับ {name}</h1>
          <span>
            {role === "admin"
              ? "สรุปความเคลื่อนไหวจากฐานข้อมูล"
              : role === "staff"
                ? "รายการงานที่ได้รับมอบหมาย"
                : "ความคืบหน้ารายงานของคุณ"}
          </span>
        </div>
        <Button
          icon={<Plus />}
          onClick={() =>
            (location.href =
              role === "citizen"
                ? "/citizen/issues/create"
                : role === "admin"
                  ? "/admin/issues"
                  : "/staff/issues")
          }
        >
          {role === "citizen"
            ? "แจ้งปัญหาใหม่"
            : role === "admin"
              ? "จัดการปัญหา"
              : "ดูงานที่ได้รับมอบหมาย"}
        </Button>
      </div>
      {statsError && <p role="alert" className="form-error">{statsError}</p>}
      <div className={`stat-grid ${stats.length > 4 ? "wide" : ""}`}>
        {stats.map((s) => (
          <StatCard
            key={s[0]}
            data={s as [string, string, string, typeof FileText, string]}
          />
        ))}
      </div>
      {role === "admin" && <AnalyticsOverview />}
      {role === "staff" && <PriorityTasks />}
      <div className="dashboard-grid">
        <Card
          title={
            role === "citizen"
              ? "รายการแจ้งล่าสุด"
              : role === "staff"
                ? "งานที่ได้รับมอบหมาย"
                : "รายการแจ้งล่าสุด"
          }
          action={
            <Link to={`/${role}/issues`}>
              ดูทั้งหมด <ChevronRight />
            </Link>
          }
        >
          <IssueTable role={role} />
        </Card>
        <Card title="กิจกรรมล่าสุด">
          <ActivityList role={role} />
        </Card>
      </div>
      {role === "citizen" && (
        <div className="quick-actions">
          <b>เมนูลัด</b>
          <Link to="/citizen/issues/create">
            <span>
              <Plus />
            </span>
            <div>
              <strong>แจ้งปัญหา</strong>
              <small>แจ้งสิ่งที่ต้องการให้ดูแล</small>
            </div>
            <ChevronRight />
          </Link>
          <Link to="/issues">
            <span>
              <Search />
            </span>
            <div>
              <strong>สำรวจพื้นที่ของคุณ</strong>
              <small>ดูรายงานจากชุมชน</small>
            </div>
            <ChevronRight />
          </Link>
          <Link to="/citizen/notifications">
            <span>
              <Bell />
            </span>
            <div>
              <strong>ดูการอัปเดต</strong>
              <small>การแจ้งเตือนของคุณ</small>
            </div>
            <ChevronRight />
          </Link>
        </div>
      )}
    </DashboardLayout>
  );
}
function StatCard({
  data: [label, value, delta, Icon, color],
}: {
  data: [string, string, string, typeof FileText, string];
}) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`}>
        <Icon />
      </div>
      <div className="stat-label">
        {label}
        <MoreHorizontal />
      </div>
      <strong>{value}</strong>
      <small>{delta}</small>
    </div>
  );
}

function AnalyticsOverview() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    apiRequest<{ analytics: AnalyticsData }>("/admin/analytics")
      .then(({ analytics: result }) => setAnalytics(result))
      .catch((e) => setError(e instanceof Error ? e.message : "โหลดข้อมูลวิเคราะห์ไม่สำเร็จ"));
  }, []);
  const months = analytics?.monthlyReports || [];
  const recentTotal = months.reduce((sum, item) => sum + item.count, 0);
  const maxMonthly = Math.max(1, ...months.map((item) => item.count));
  const points = months
    .map((item, index) => {
      const x = months.length > 1 ? (index * 600) / (months.length - 1) : 300;
      const y = 150 - (item.count / maxMonthly) * 120;
      return `${x},${y}`;
    })
    .join(" ");
  const statusItems = analytics
    ? [
        { label: "แก้ไขแล้ว", count: analytics.overview.resolved, color: "#16a34a" },
        { label: "กำลังดำเนินการ", count: analytics.overview.inProgress, color: "#7c3aed" },
        { label: "กำลังตรวจสอบ", count: analytics.overview.underReview, color: "#2563eb" },
        { label: "รอตรวจสอบ", count: analytics.overview.pending, color: "#f59e0b" },
        { label: "ไม่รับเรื่อง", count: analytics.overview.rejected, color: "#94a3b8" },
      ]
    : [];
  let statusPosition = 0;
  const statusGradient = analytics?.overview.total
    ? `conic-gradient(${statusItems.map((item) => {
        const start = statusPosition;
        statusPosition += (item.count / analytics.overview.total) * 100;
        return `${item.color} ${start}% ${statusPosition}%`;
      }).join(", ")})`
    : "#e2e8f0";
  const maxCategory = Math.max(
    1,
    ...(analytics?.categoryReports.map((item) => item.count) || []),
  );
  return (
    <>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="analytics-row">
      <Card
        title="ภาพรวมรายงาน"
        action={<span className="muted">6 เดือนล่าสุด</span>}
      >
        <div className="chart-head">
          <strong>{analytics ? recentTotal.toLocaleString("th-TH") : "—"}</strong>
          <span>รายงานใหม่ในช่วงนี้</span>
        </div>
        <svg className="line-chart" viewBox="0 0 600 180">
          <defs>
            <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2563eb" stopOpacity=".18" />
              <stop offset="1" stopColor="#2563eb" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon
            className="area"
            points={points ? `${points} 600,180 0,180` : "0,180 600,180"}
          />
          <polyline
            className="line"
            points={points}
          />
        </svg>
        <div className="chart-labels">
          {months.map(({ month }) => (
            <span key={month}>
              {new Date(`${month}-01T00:00:00`).toLocaleDateString("th-TH", {
                month: "short",
              })}
            </span>
          ))}
        </div>
      </Card>
      <Card title="ปัญหาแยกตามหมวดหมู่">
        <div className="bar-chart">
          {(analytics?.categoryReports || []).map((item) => (
            <div key={item.name}>
              <span>{item.name}</span>
              <i>
                <b style={{ width: `${(item.count / maxCategory) * 100}%` }} />
              </i>
              <strong>{item.count}</strong>
            </div>
          ))}
          {analytics && !analytics.categoryReports.length && (
            <p className="muted">ยังไม่มีหมวดหมู่</p>
          )}
        </div>
      </Card>
      <Card title="สัดส่วนสถานะ">
        <div className="donut-wrap">
          <div className="donut" style={{ background: statusGradient }}>
            <span>
              <b>{analytics?.overview.total.toLocaleString("th-TH") ?? "—"}</b>ทั้งหมด
            </span>
          </div>
          <div className="legend">
            {statusItems.map((item) => (
              <span key={item.label}>
                <i style={{ backgroundColor: item.color }} />
                {item.label} <b>{item.count.toLocaleString("th-TH")}</b>
              </span>
            ))}
          </div>
        </div>
      </Card>
      </div>
    </>
  );
}

function PriorityTasks() {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    apiRequest<{ issues: any[] }>("/issues?assigned=true")
      .then(({ issues: items }) => {
        const rank: Record<string, number> = {
          URGENT: 0,
          HIGH: 1,
          MEDIUM: 2,
          LOW: 3,
        };
        setRows(
          items
            .filter((item) => !["RESOLVED", "REJECTED"].includes(item.status))
            .sort((a, b) => (rank[a.priority] ?? 4) - (rank[b.priority] ?? 4))
            .slice(0, 3),
        );
      })
      .catch((e) => setError(e instanceof Error ? e.message : "โหลดงานไม่สำเร็จ"));
  }, []);
  return (
    <Card
      title="งานสำคัญ"
      action={
        <Link to="/staff/issues">
          ดูงานทั้งหมด <ChevronRight />
        </Link>
      }
    >
      <div className="priority-tasks">
        {rows.map((x, i) => (
          <Link to={`/staff/issues/${x.referenceNo}`} key={x.id}>
            <span className={`task-rank ${x.priority === "URGENT" ? "urgent" : ""}`}>
              <AlertTriangle />
            </span>
            <div>
              <b>{x.title}</b>
              <small>
                <MapPin /> {x.location} · {new Date(x.createdAt).toLocaleDateString("th-TH")}
              </small>
            </div>
            <PriorityBadge
              value={({
                LOW: "Low",
                MEDIUM: "Medium",
                HIGH: "High",
                URGENT: "Urgent",
              } as Record<string, Priority>)[x.priority] || "Medium"}
            />
            <ChevronRight />
          </Link>
        ))}
        {error && <p role="alert" className="form-error">{error}</p>}
        {!error && !rows.length && <p className="muted">ไม่มีงานที่ได้รับมอบหมายและยังเปิดอยู่</p>}
      </div>
    </Card>
  );
}

function IssueTable({ role = "citizen" }: { role?: Role }) {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    apiRequest<{ issues: any[] }>(
      `/issues${role === "staff" ? "?assigned=true" : role === "citizen" ? "?mine=true" : ""}`,
    )
      .then((r) => setRows(r.issues.slice(0, 5)))
    .catch((e) => setError(e instanceof Error ? e.message : "โหลดรายงานไม่สำเร็จ"));
  }, [role]);
  const labels: any = {
    PENDING: "รอตรวจสอบ",
    UNDER_REVIEW: "กำลังตรวจสอบ",
    IN_PROGRESS: "กำลังดำเนินการ",
    RESOLVED: "แก้ไขแล้ว",
    REJECTED: "ไม่รับเรื่อง",
  };
  const priorities: any = {
    LOW: "ต่ำ",
    MEDIUM: "ปานกลาง",
    HIGH: "สูง",
    URGENT: "เร่งด่วน",
  };
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>ปัญหา</th>
            <th>หมวดหมู่</th>
            <th>พื้นที่</th>
            <th>ความสำคัญ</th>
            <th>สถานะ</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.id}>
              <td>
                <Link
                  className="table-title"
                  to={`/${role}/issues/${x.referenceNo}`}
                >
                  <span>{x.referenceNo}</span>
                  {x.title}
                </Link>
              </td>
              <td>{x.category?.name || "-"}</td>
              <td>{x.location}</td>
              <td>{priorities[x.priority] || x.priority}</td>
              <td>{labels[x.status] || x.status}</td>
              <td>
                <Link
                  className="icon-button"
                  to={`/${role}/issues/${x.referenceNo}`}
                >
                  <ChevronRight />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {error && <p role="alert" className="form-error">{error}</p>}
      {!rows.length && <p className="muted">ยังไม่มีรายการในขณะนี้</p>}
    </div>
  );
}

function ActivityList({ role }: { role: Role }) {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (role === "admin")
      apiRequest<{ logs: any[] }>("/admin/logs")
        .then((r) => setRows(r.logs.slice(0, 4)))
        .catch((e) => setError(e instanceof Error ? e.message : "โหลดกิจกรรมไม่สำเร็จ"));
    else
      apiRequest<{ notifications: any[] }>("/notifications")
        .then((r) => setRows(r.notifications.slice(0, 4)))
        .catch((e) => setError(e instanceof Error ? e.message : "โหลดกิจกรรมไม่สำเร็จ"));
  }, [role]);
  return (
    <div className="activity-list">
      {rows.map((x, i) => (
        <div key={x.id}>
          <span className={`activity-dot d${i}`}>
            <Activity />
          </span>
          <div>
            <b>{role === "admin" ? `${x.action} · ${x.entity}` : x.title}</b>
            <p>{role === "admin" ? x.details : x.message}</p>
            <small>{new Date(x.createdAt).toLocaleString("th-TH")}</small>
          </div>
        </div>
      ))}
      {error && <p role="alert" className="form-error">{error}</p>}
      {!rows.length && <p className="muted">ยังไม่มีกิจกรรมล่าสุด</p>}
    </div>
  );
}
function ListingPage({
  role,
  type,
}: {
  role: Role;
  type: "issues" | "history" | "users" | "staff" | "categories" | "logs";
}) {
  const [statData, setStatData] = useState<
    Array<[string, string, string, typeof FileText, string]> | null
  >(null);
  const [statsError, setStatsError] = useState("");
  useEffect(() => {
    setStatData(null);
    setStatsError("");
    if (type !== "issues" && type !== "users" && type !== "staff") return;
    if (type === "issues" && role !== "admin") {
      const filter = role === "staff" ? "assigned=true" : "mine=true";
      apiRequest<{ issues: any[] }>(`/issues?${filter}`)
        .then(({ issues: rows }) => {
          const count = (status: string) =>
            rows.filter((item) => item.status === status).length;
          setStatData([
            ["รายงานทั้งหมด", String(rows.length), "ข้อมูลปัจจุบัน", FileText, "blue"],
            ["รอตรวจสอบ", String(count("PENDING")), "ข้อมูลปัจจุบัน", Clock3, "amber"],
            ["กำลังดำเนินการ", String(count("IN_PROGRESS")), "ข้อมูลปัจจุบัน", Wrench, "purple"],
            ["แก้ไขแล้ว", String(count("RESOLVED")), "ข้อมูลปัจจุบัน", CheckCircle2, "green"],
          ]);
        })
        .catch((e) => setStatsError(e instanceof Error ? e.message : "โหลดสถิติไม่สำเร็จ"));
      return;
    }
    apiRequest<{ overview: any }>("/admin/overview")
      .then(({ overview }) => {
        if (type === "issues") {
          setStatData([
            ["ปัญหาทั้งหมด", String(overview.issues), "ข้อมูลปัจจุบัน", FileText, "blue"],
            ["รอตรวจสอบ", String(overview.pending), "ข้อมูลปัจจุบัน", Clock3, "amber"],
            ["กำลังดำเนินการ", String(overview.inProgress), "ข้อมูลปัจจุบัน", Wrench, "purple"],
            ["แก้ไขแล้ว", String(overview.resolved), "ข้อมูลปัจจุบัน", CheckCircle2, "green"],
          ]);
          return;
        }
        const total = type === "staff" ? overview.totalStaff : overview.totalUsers;
        const active = type === "staff" ? overview.staff : overview.activeUsers;
        setStatData([
          [type === "staff" ? "เจ้าหน้าที่ทั้งหมด" : "ผู้ใช้ทั้งหมด", String(total), "ข้อมูลปัจจุบัน", Users, "blue"],
          ["ใช้งาน", String(active), "บัญชีที่ใช้งาน", CheckCircle2, "green"],
          ["ปิดใช้งาน", String(total - active), "บัญชีที่ปิดใช้งาน", Clock3, "amber"],
        ]);
      })
      .catch((e) => setStatsError(e instanceof Error ? e.message : "โหลดสถิติไม่สำเร็จ"));
  }, [role, type]);
  const cfg = {
    issues: {
      title:
        role === "admin"
          ? "จัดการปัญหา"
          : role === "staff"
            ? "งานที่ได้รับมอบหมาย"
            : "รายการแจ้งของฉัน",
      desc:
        role === "admin"
          ? "ตรวจสอบ มอบหมาย และจัดการปัญหาที่ได้รับแจ้งทั้งหมด"
          : "ติดตามและจัดการรายการแจ้งได้ในที่เดียว",
    },
    history: {
      title: "ประวัติการทำงาน",
      desc: "ตรวจสอบงานที่เสร็จสิ้นและหลักฐานการแก้ไข",
    },
    users: {
      title: "จัดการผู้ใช้",
      desc: "จัดการบัญชีประชาชน สิทธิ์ และการเข้าถึง",
    },
    staff: {
      title: "จัดการเจ้าหน้าที่",
      desc: "จัดการเจ้าหน้าที่ ภาระงาน และประสิทธิภาพ",
    },
    categories: {
      title: "จัดการหมวดหมู่",
      desc: "จัดการหมวดหมู่ปัญหาภายในแพลตฟอร์ม",
    },
    logs: {
      title: "บันทึกกิจกรรม",
      desc: "ตรวจสอบกิจกรรมและการเปลี่ยนแปลงสำคัญทั้งหมด",
    },
  }[type];
  return (
    <DashboardLayout role={role}>
      <PageHeader title={cfg.title} desc={cfg.desc} />
      {statsError && <p role="alert" className="form-error">{statsError}</p>}
      {statData && (
        <div className="stat-grid compact">
          {statData.map((data) => (
            <StatCard key={data[0]} data={data} />
          ))}
        </div>
      )}
      <div className="table-card">
        <div className="table-tools">
          <span className="muted">ข้อมูลจากฐานข้อมูล FixMyCommunity</span>
        </div>
        {type === "issues" && (
          <IssueManagementTable role={role} />
        )}
        {type === "history" && <HistoryTable />}
        {type === "users" && <UsersTable />}
        {type === "staff" && <StaffTable />}
        {type === "categories" && <CategoriesList />}
        {type === "logs" && <LogsTable />}
      </div>
    </DashboardLayout>
  );
}

function PageHeader({
  title,
  desc,
  action,
}: {
  title: string;
  desc: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {action}
    </div>
  );
}
function IssueManagementTable({ role }: { role: Role }) {
  const [rows, setRows] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const load = () =>
    apiRequest<{ issues: any[] }>(
      `/issues${role === "staff" ? "?assigned=true" : role === "citizen" ? "?mine=true" : ""}`,
    )
      .then((r) => setRows(r.issues))
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
    if (role === "admin")
      apiRequest<{ users: any[] }>("/admin/users")
        .then((r) =>
          setStaff(r.users.filter((u) => u.role === "STAFF" && u.isActive)),
        )
        .catch((e) => setError(e instanceof Error ? e.message : "โหลดเจ้าหน้าที่ไม่สำเร็จ"));
  }, [role]);
  const updateStatus = async (id: string, status: string) => {
    setBusy(id);
    setError("");
    try {
      await apiRequest(`/issues/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, note: "อัปเดตจากหน้าจัดการ" }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "อัปเดตไม่สำเร็จ");
    } finally {
      setBusy("");
    }
  };
  const assign = async (id: string, assigneeId: string) => {
    if (!assigneeId) return;
    setBusy(id);
    setError("");
    try {
      await apiRequest(`/issues/${id}/assign`, {
        method: "PATCH",
        body: JSON.stringify({ assigneeId }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "มอบหมายไม่สำเร็จ");
    } finally {
      setBusy("");
    }
  };
  const remove = async (id: string) => {
    if (!window.confirm("ยืนยันลบรายการปัญหานี้หรือไม่?")) return;
    try {
      await apiRequest(`/issues/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "ลบไม่สำเร็จ");
    }
  };
  const statusLabel: any = {
    PENDING: "รอตรวจสอบ",
    UNDER_REVIEW: "กำลังตรวจสอบ",
    IN_PROGRESS: "กำลังดำเนินการ",
    RESOLVED: "แก้ไขแล้ว",
    REJECTED: "ไม่รับเรื่อง",
  };
  const priorityLabel: any = {
    LOW: "ต่ำ",
    MEDIUM: "ปานกลาง",
    HIGH: "สูง",
    URGENT: "เร่งด่วน",
  };
  return (
    <div className="table-scroll">
      {error && <p className="form-error">{error}</p>}
      <table>
        <thead>
          <tr>
            <th>ปัญหา</th>
            <th>หมวดหมู่</th>
            {role === "admin" && <th>ผู้แจ้ง</th>}
            <th>พื้นที่</th>
            <th>ความสำคัญ</th>
            <th>สถานะ</th>
            {role === "admin" && <th>มอบหมาย</th>}
            <th>วันที่</th>
            <th>การดำเนินการ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.id}>
              <td>
                <Link
                  className="table-title"
                  to={`/${role}/issues/${x.referenceNo}`}
                >
                  <span>{x.referenceNo}</span>
                  {x.title}
                </Link>
              </td>
              <td>{x.category?.name || "-"}</td>
              {role === "admin" && <td>{x.reporter?.fullName || "-"}</td>}
              <td>{x.location}</td>
              <td>{priorityLabel[x.priority] || x.priority}</td>
              <td>
                <select
                  aria-label="เปลี่ยนสถานะ"
                  disabled={role === "citizen" || busy === x.id}
                  value={x.status}
                  onChange={(e) => updateStatus(x.id, e.target.value)}
                >
                  <option value="PENDING">รอตรวจสอบ</option>
                  <option value="UNDER_REVIEW">กำลังตรวจสอบ</option>
                  <option value="IN_PROGRESS">กำลังดำเนินการ</option>
                  <option value="RESOLVED">แก้ไขแล้ว</option>
                  <option value="REJECTED">ไม่รับเรื่อง</option>
                </select>
                <small className="block">{statusLabel[x.status]}</small>
              </td>
              {role === "admin" && (
                <td>
                  <select
                    aria-label="มอบหมายเจ้าหน้าที่"
                    value={x.assigneeId || ""}
                    onChange={(e) => assign(x.id, e.target.value)}
                  >
                    <option value="">ยังไม่มอบหมาย</option>
                    {staff.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName}
                      </option>
                    ))}
                  </select>
                </td>
              )}
              <td>{new Date(x.createdAt).toLocaleDateString("th-TH")}</td>
              <td>
                <div className="row-actions">
                  <Link
                    className="icon-button"
                    to={`/${role}/issues/${x.referenceNo}`}
                  >
                    <Eye />
                  </Link>
                  {role === "admin" && (
                    <button
                      className="icon-button"
                      onClick={() => remove(x.id)}
                      aria-label="ลบรายการ"
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && !error && <p className="muted">ยังไม่มีรายการ</p>}
    </div>
  );
}
function HistoryTable() {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    apiRequest<{ issues: any[] }>("/issues?status=RESOLVED&assigned=true")
      .then((r) => setRows(r.issues))
      .catch((e) => setError(e instanceof Error ? e.message : "โหลดประวัติงานไม่สำเร็จ"));
  }, []);
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>ปัญหา</th>
            <th>หมวดหมู่</th>
            <th>พื้นที่</th>
            <th>วันที่เสร็จสิ้น</th>
            <th>สถานะ</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.id}>
              <td>
                <b>{x.title}</b>
                <small className="block">{x.referenceNo}</small>
              </td>
              <td>{x.category?.name}</td>
              <td>{x.location}</td>
              <td>{new Date(x.updatedAt).toLocaleDateString("th-TH")}</td>
              <td>แก้ไขแล้ว</td>
              <td>
                <Link
                  className="icon-button"
                  to={`/staff/issues/${x.referenceNo}`}
                >
                  <Eye />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {error && <p role="alert" className="form-error">{error}</p>}
      {!rows.length && !error && <p className="muted">ยังไม่มีประวัติงานที่เสร็จสิ้น</p>}
    </div>
  );
}
function UsersTable() {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");
  const load = () =>
    apiRequest<{ users: any[] }>("/admin/users")
      .then((r) => setRows(r.users))
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  const add = async () => {
    const fullName = window.prompt("ชื่อ-นามสกุล");
    if (!fullName) return;
    const email = window.prompt("อีเมล");
    if (!email) return;
    const password = window.prompt("รหัสผ่านเริ่มต้น (อย่างน้อย 8 ตัวอักษร)");
    if (!password) return;
    try {
      await apiRequest("/admin/users", {
        method: "POST",
        body: JSON.stringify({ fullName, email, password, role: "CITIZEN" }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "เพิ่มผู้ใช้ไม่สำเร็จ");
    }
  };
  const toggle = async (u: any) => {
    try {
      await apiRequest(`/admin/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "แก้ไขผู้ใช้ไม่สำเร็จ");
    }
  };
  return (
    <div className="table-scroll">
      <div className="form-actions">
        <Button icon={<Plus />} onClick={add}>
          เพิ่มผู้ใช้
        </Button>
      </div>
      {error && <p className="form-error">{error}</p>}
      <table>
        <thead>
          <tr>
            <th>ผู้ใช้</th>
            <th>อีเมล</th>
            <th>โทรศัพท์</th>
            <th>บทบาท</th>
            <th>สถานะ</th>
            <th>วันที่สมัคร</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((u) => (
            <tr key={u.id}>
              <td>
                <div className="user-cell">
                  <span className="avatar">
                    {u.fullName
                      .split(" ")
                      .map((x: string) => x[0])
                      .join("")
                      .slice(0, 2)}
                  </span>
                  <b>{u.fullName}</b>
                </div>
              </td>
              <td>{u.email}</td>
              <td>{u.phone || "-"}</td>
              <td>{u.role}</td>
              <td>{u.isActive ? "ใช้งาน" : "ปิดใช้งาน"}</td>
              <td>{new Date(u.createdAt).toLocaleDateString("th-TH")}</td>
              <td>
                <button
                  className="icon-button"
                  onClick={() => toggle(u)}
                  title={u.isActive ? "ปิดใช้งาน" : "เปิดใช้งาน"}
                >
                  {u.isActive ? <LockKeyhole /> : <CheckCircle2 />}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function StaffTable() {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");
  const load = () =>
    apiRequest<{ users: any[] }>("/admin/users")
      .then((r) => setRows(r.users.filter((u) => u.role === "STAFF")))
      .catch((e) => setError(e instanceof Error ? e.message : "โหลดเจ้าหน้าที่ไม่สำเร็จ"));
  useEffect(() => {
    load();
  }, []);
  const add = async () => {
    const fullName = window.prompt("ชื่อ-นามสกุลเจ้าหน้าที่");
    if (!fullName) return;
    const email = window.prompt("อีเมลเจ้าหน้าที่");
    if (!email) return;
    const password = window.prompt("รหัสผ่านเริ่มต้น (อย่างน้อย 8 ตัวอักษร)");
    if (!password) return;
    try {
      await apiRequest("/admin/users", {
        method: "POST",
        body: JSON.stringify({ fullName, email, password, role: "STAFF" }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "เพิ่มเจ้าหน้าที่ไม่สำเร็จ");
    }
  };
  return (
    <div className="table-scroll">
      <div className="form-actions">
        <Button icon={<Plus />} onClick={add}>
          เพิ่มเจ้าหน้าที่
        </Button>
      </div>
      {error && <p className="form-error">{error}</p>}
      <table>
        <thead>
          <tr>
            <th>เจ้าหน้าที่</th>
            <th>ข้อมูลติดต่อ</th>
            <th>สถานะ</th>
            <th>วันที่เพิ่ม</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((u) => (
            <tr key={u.id}>
              <td>
                <div className="user-cell">
                  <span className="avatar">
                    {u.fullName
                      .split(" ")
                      .map((x: string) => x[0])
                      .join("")
                      .slice(0, 2)}
                  </span>
                  <b>{u.fullName}</b>
                </div>
              </td>
              <td>
                {u.email}
                <br />
                <small>{u.phone || "-"}</small>
              </td>
              <td>{u.isActive ? "ใช้งาน" : "ปิดใช้งาน"}</td>
              <td>{new Date(u.createdAt).toLocaleDateString("th-TH")}</td>
              <td>
                <button
                  className="icon-button"
                  onClick={async () => {
                    try {
                      await apiRequest(`/admin/users/${u.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ isActive: !u.isActive }),
                      });
                      await load();
                    } catch (e) {
                      setError(e instanceof Error ? e.message : "แก้ไขเจ้าหน้าที่ไม่สำเร็จ");
                    }
                  }}
                >
                  {u.isActive ? <LockKeyhole /> : <CheckCircle2 />}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="muted">ยังไม่มีบัญชีเจ้าหน้าที่</p>}
    </div>
  );
}
function CategoriesList() {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");
  const load = () =>
    apiRequest<{ categories: any[] }>("/admin/categories")
      .then((r) => setRows(r.categories))
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  const add = async () => {
    const name = window.prompt("ชื่อหมวดหมู่ใหม่");
    if (!name?.trim()) return;
    try {
      await apiRequest("/admin/categories", {
        method: "POST",
        body: JSON.stringify({ name: name.trim() }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "เพิ่มหมวดหมู่ไม่สำเร็จ");
    }
  };
  return (
    <div className="category-list">
      {error && <p className="form-error">{error}</p>}
      <div className="form-actions">
        <Button icon={<Plus />} onClick={add}>
          เพิ่มหมวดหมู่
        </Button>
      </div>
      {rows.map((c, i) => (
        <div key={c.id}>
          <span className={`category-icon c${i % 5}`}>
            <Building2 />
          </span>
          <div>
            <b>{c.name}</b>
            <p>{c.description || "ไม่มีคำอธิบาย"}</p>
          </div>
          <span className="badge">{c.isActive ? "ใช้งาน" : "ปิดใช้งาน"}</span>
          <button
            className="icon-button"
            onClick={async () => {
              const name = window.prompt("แก้ไขชื่อหมวดหมู่", c.name);
              if (!name?.trim()) return;
              try {
                await apiRequest(`/admin/categories/${c.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({ name: name.trim() }),
                });
                await load();
              } catch (e) {
                setError(e instanceof Error ? e.message : "แก้ไขไม่สำเร็จ");
              }
            }}
          >
            <Pencil />
          </button>
          <button
            className="icon-button"
            title={c.isActive ? "ปิดใช้งานหมวดหมู่" : "เปิดใช้งานหมวดหมู่"}
            onClick={async () => {
              try {
                await apiRequest(`/admin/categories/${c.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({ isActive: !c.isActive }),
                });
                await load();
              } catch (e) {
                setError(e instanceof Error ? e.message : "เปลี่ยนสถานะหมวดหมู่ไม่สำเร็จ");
              }
            }}
          >
            {c.isActive ? <LockKeyhole /> : <CheckCircle2 />}
          </button>
        </div>
      ))}
    </div>
  );
}
function LogsTable() {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    apiRequest<{ logs: any[] }>("/admin/logs")
      .then((r) => setRows(r.logs))
      .catch((e) => setError(e instanceof Error ? e.message : "โหลดบันทึกกิจกรรมไม่สำเร็จ"));
  }, []);
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>วันเวลา</th>
            <th>ผู้ใช้</th>
            <th>กิจกรรม</th>
            <th>ประเภทรายการ</th>
            <th>รายละเอียด</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.id}>
              <td>{new Date(x.createdAt).toLocaleString("th-TH")}</td>
              <td>{x.user?.fullName || "ระบบ"}</td>
              <td>{x.action}</td>
              <td>{x.entity}</td>
              <td>{x.details || "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {error && <p role="alert" className="form-error">{error}</p>}
      {!rows.length && !error && <p className="muted">ยังไม่มีบันทึกกิจกรรม</p>}
    </div>
  );
}
function NotificationsPage({ role }: { role: Role }) {
  const [items, setItems] = useState<any[]>([]);
  const [tab, setTab] = useState("all");
  const [error, setError] = useState("");
  const reload = () =>
    apiRequest<{ notifications: any[] }>("/notifications")
      .then((r) => setItems(r.notifications))
      .catch((e) => setError(e.message));
  useEffect(() => {
    reload();
  }, []);
  const markRead = async (id: string) => {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: "PATCH" });
      setItems((v) => v.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ");
    }
  };
  const markAll = async () => {
    try {
      await apiRequest("/notifications/read-all", { method: "PATCH" });
      setItems((v) => v.map((n) => ({ ...n, isRead: true })));
    } catch (e) {
      setError(e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ");
    }
  };
  const visible = items.filter((n) =>
    tab === "unread"
      ? !n.isRead
      : tab === "updates"
        ? !!n.issueId
        : tab === "assignments"
          ? /assign/i.test(n.title)
          : true,
  );
  return (
    <DashboardLayout role={role}>
      <PageHeader
        title="การแจ้งเตือน"
        desc="ติดตามรายงาน งาน และกิจกรรมในชุมชน"
        action={
          <Button variant="secondary" icon={<Check />} onClick={markAll}>
            อ่านทั้งหมด
          </Button>
        }
      />
      <div className="notifications-card">
        <div className="notification-tabs">
          <button
            onClick={() => setTab("all")}
            className={tab === "all" ? "active" : ""}
          >
            ทั้งหมด <span>{items.length}</span>
          </button>
          <button
            onClick={() => setTab("unread")}
            className={tab === "unread" ? "active" : ""}
          >
            ยังไม่อ่าน <span>{items.filter((n) => !n.isRead).length}</span>
          </button>
          <button
            onClick={() => setTab("updates")}
            className={tab === "updates" ? "active" : ""}
          >
            อัปเดตปัญหา
          </button>
          <button
            onClick={() => setTab("assignments")}
            className={tab === "assignments" ? "active" : ""}
          >
            งานที่มอบหมาย
          </button>
        </div>
        {error && <p className="form-error">{error}</p>}
        {visible.map((n) => (
          <div
            className={`notification-row ${n.isRead ? "" : "unread"}`}
            key={n.id}
          >
            <span className="notification-icon">
              <Bell />
            </span>
            <div>
              <div>
                <b>{n.title}</b>
                {!n.isRead && <i />}
              </div>
              <p>{n.message}</p>
              <small>
                <FileText /> {n.issueId || "FixMyCommunity"} ·{" "}
                {new Date(n.createdAt).toLocaleString("th-TH")}
              </small>
            </div>
            {!n.isRead && (
              <Button variant="ghost" onClick={() => markRead(n.id)}>
                ทำเครื่องหมายว่าอ่านแล้ว
              </Button>
            )}
            <ChevronRight />
          </div>
        ))}
        {!visible.length && <p className="muted">ไม่มีการแจ้งเตือนในหมวดนี้</p>}
      </div>
    </DashboardLayout>
  );
}
function ProfilePage({ role }: { role: Role }) {
  const [form, setForm] = useState({ fullName: "", email: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  useEffect(() => {
    apiRequest<{ user: any }>("/auth/me")
      .then(({ user }) =>
        setForm({
          fullName: user.fullName,
          email: user.email,
          phone: user.phone || "",
        }),
      )
      .catch((e) => setError(e.message));
  }, []);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await apiRequest<{ user: any }>("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          fullName: form.fullName,
          phone: form.phone || null,
        }),
      });
      setForm((v) => ({
        ...v,
        fullName: r.user.fullName,
        phone: r.user.phone || "",
      }));
      setMessage("บันทึกข้อมูลโปรไฟล์แล้ว");
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };
  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("รหัสผ่านใหม่และการยืนยันไม่ตรงกัน");
      return;
    }
    setPasswordBusy(true);
    try {
      const result = await apiRequest<{ message: string }>("/auth/me/password", {
        method: "PATCH",
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setPasswordMessage(result.message);
    } catch (e) {
      setPasswordError(e instanceof Error ? e.message : "เปลี่ยนรหัสผ่านไม่สำเร็จ");
    } finally {
      setPasswordBusy(false);
    }
  };
  return (
    <DashboardLayout role={role}>
      <PageHeader title="ตั้งค่าโปรไฟล์" desc="จัดการข้อมูลส่วนตัวของบัญชี" />
      <div className="profile-grid">
        <Card title="ข้อมูลโปรไฟล์">
          <form onSubmit={save}>
            <div className="profile-banner">
              <div className="avatar-xl">
                {form.fullName
                  .split(" ")
                  .map((x) => x[0])
                  .join("")
                  .slice(0, 2) || "U"}
              </div>
              <div>
                <h2>{form.fullName || "บัญชีผู้ใช้"}</h2>
                <p>
                  {role === "admin"
                    ? "ผู้ดูแลระบบ"
                    : role === "staff"
                      ? "เจ้าหน้าที่"
                      : "บัญชีประชาชน"}
                </p>
              </div>
            </div>
            <label className="field">
              <span>
                ชื่อ-นามสกุล<em>*</em>
              </span>
              <input
                required
                minLength={2}
                value={form.fullName}
                onChange={(e) =>
                  setForm((v) => ({ ...v, fullName: e.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>อีเมล</span>
              <input readOnly value={form.email} />
            </label>
            <label className="field">
              <span>เบอร์โทรศัพท์</span>
              <input
                value={form.phone}
                onChange={(e) =>
                  setForm((v) => ({ ...v, phone: e.target.value }))
                }
              />
            </label>
            <div className="form-actions">
              <Button type="submit" disabled={busy}>
                {busy ? "กำลังบันทึก..." : "บันทึกการเปลี่ยนแปลง"}
              </Button>
            </div>
            {message && <p className="form-success">{message}</p>}
            {error && <p className="form-error">{error}</p>}
          </form>
        </Card>
        <Card title="ความปลอดภัย">
          <form onSubmit={changePassword}>
            <label className="field">
              <span>รหัสผ่านปัจจุบัน<em>*</em></span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="current-password"
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm((v) => ({ ...v, currentPassword: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>รหัสผ่านใหม่<em>*</em></span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm((v) => ({ ...v, newPassword: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>ยืนยันรหัสผ่านใหม่<em>*</em></span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm((v) => ({ ...v, confirmPassword: e.target.value }))}
              />
            </label>
            <div className="form-actions">
              <Button type="submit" disabled={passwordBusy}>
                {passwordBusy ? "กำลังเปลี่ยน..." : "เปลี่ยนรหัสผ่าน"}
              </Button>
            </div>
            {passwordMessage && <p className="form-success">{passwordMessage}</p>}
            {passwordError && <p role="alert" className="form-error">{passwordError}</p>}
          </form>
        </Card>
      </div>
    </DashboardLayout>
  );
}
function CreateIssuePage() {
  const [categories, setCategories] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [form, setForm] = useState({
    title: "",
    description: "",
    categoryId: "",
    location: "",
    address: "",
    priority: "MEDIUM",
  });

  const previews = useMemo(
    () => images.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [images],
  );

  useEffect(() => {
    return () => previews.forEach((item) => URL.revokeObjectURL(item.url));
  }, [previews]);

  useEffect(() => {
    apiRequest<{ categories: Array<{ id: string; name: string }> }>(
      "/issues/categories",
    )
      .then((r) => {
        setCategories(r.categories);
        if (r.categories[0]) {
          setForm((v) => ({ ...v, categoryId: r.categories[0].id }));
        }
      })
      .catch((e) => setError(e.message));
  }, []);

  const update = (key: keyof typeof form, value: string) =>
    setForm((v) => ({ ...v, [key]: value }));

  const addImages = (files: FileList | null) => {
    if (!files) return;
    setError("");
    const selected = Array.from(files);
    const allowed = ["image/jpeg", "image/png", "image/webp"];

    for (const file of selected) {
      if (!allowed.includes(file.type)) {
        setError("รองรับเฉพาะไฟล์ JPG, PNG และ WEBP");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(`ไฟล์ ${file.name} มีขนาดเกิน 5 MB`);
        return;
      }
    }

    if (images.length + selected.length > 6) {
      setError("แนบรูปภาพได้สูงสุด 6 รูป");
      return;
    }
    setImages((current) => [...current, ...selected]);
  };

  const removeImage = (index: number) =>
    setImages((current) => current.filter((_, i) => i !== index));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const uploadedPaths: string[] = [];

    try {
      const uploadedImages: string[] = [];
      for (const file of images) {
        const uploaded = await uploadIssueImage(file);
        uploadedPaths.push(uploaded.path);
        uploadedImages.push(uploaded.publicUrl);
      }
      const payload = { ...form, images: uploadedImages };
      const r = await apiRequest<{ issue: { referenceNo: string } }>(
        "/issues",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );

      uploadedPaths.length = 0;
      setMessage(`ส่งรายงาน ${r.issue.referenceNo} สำเร็จ`);
      setForm((v) => ({
        ...v,
        title: "",
        description: "",
        location: "",
        address: "",
      }));
      setImages([]);
    } catch (e) {
      let errorMessage = e instanceof Error ? e.message : "ส่งรายงานไม่สำเร็จ";
      if (uploadedPaths.length > 0) {
        try {
          await removeIssueImages(uploadedPaths);
        } catch (cleanupError) {
          console.error("Unable to clean up uploaded issue images", cleanupError);
          errorMessage += " และลบรูปที่อัปโหลดค้างไว้ไม่สำเร็จ";
        }
      }
      setError(errorMessage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout role="citizen">
      <PageHeader
        title="แจ้งปัญหาใหม่"
        desc="ระบุข้อมูลให้ชัดเจนเพื่อช่วยให้ทีมที่เกี่ยวข้องตอบสนองได้รวดเร็ว"
      />
      <form className="create-layout" onSubmit={submit}>
        <div>
          <Card title="รายละเอียดปัญหา">
            <label className="field">
              <span>
                หัวข้อปัญหา<em>*</em>
              </span>
              <input
                required
                minLength={5}
                maxLength={140}
                value={form.title}
                onChange={(e) => update("title", e.target.value)}
                placeholder="อธิบายปัญหาโดยย่อ"
              />
            </label>
            <label className="field">
              <span>
                รายละเอียด<em>*</em>
              </span>
              <textarea
                required
                minLength={10}
                maxLength={2000}
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="เกิดอะไรขึ้น? โปรดระบุรายละเอียดที่ช่วยให้เจ้าหน้าที่เข้าใจปัญหา"
              />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>
                  หมวดหมู่<em>*</em>
                </span>
                <div className="select-wrap">
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) => update("categoryId", e.target.value)}
                  >
                    <option value="">เลือกหมวดหมู่</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown />
                </div>
              </label>
              <label className="field">
                <span>ความสำคัญ</span>
                <div className="select-wrap">
                  <select
                    value={form.priority}
                    onChange={(e) => update("priority", e.target.value)}
                  >
                    <option value="LOW">ต่ำ</option>
                    <option value="MEDIUM">ปานกลาง</option>
                    <option value="HIGH">สูง</option>
                    <option value="URGENT">เร่งด่วน</option>
                  </select>
                  <ChevronDown />
                </div>
              </label>
            </div>
            <label className="field">
              <span>
                พื้นที่<em>*</em>
              </span>
              <input
                required
                minLength={2}
                value={form.location}
                onChange={(e) => update("location", e.target.value)}
                placeholder="ชื่อชุมชน / เขต / ถนน"
              />
            </label>
            <label className="field">
              <span>รายละเอียดที่อยู่เพิ่มเติม</span>
              <input
                value={form.address}
                onChange={(e) => update("address", e.target.value)}
                placeholder="ถนน จุดสังเกต หรืออาคารใกล้เคียง"
              />
            </label>
          </Card>
          <Card title="รูปภาพ">
            <p className="muted">
              แนบรูปภาพประกอบรายงานได้สูงสุด 6 รูป (JPG, PNG, WEBP) ขนาดไม่เกิน
              5 MB ต่อรูป
            </p>
            <label className="upload-zone">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={busy || images.length >= 6}
                onChange={(e) => {
                  addImages(e.target.files);
                  e.currentTarget.value = "";
                }}
              />
              <span>
                <Upload />
              </span>
              <b>
                {images.length >= 6
                  ? "แนบรูปครบ 6 รูปแล้ว"
                  : "คลิกเพื่อเลือกรูปภาพจากอุปกรณ์"}
              </b>
              <small>รองรับ JPG, PNG, WEBP · สูงสุด 6 รูป</small>
            </label>
            {previews.length > 0 && (
              <div className="previews">
                {previews.map((item, index) => (
                  <div key={`${item.file.name}-${index}`}>
                    <img src={item.url} alt={`ตัวอย่างรูปภาพ ${index + 1}`} />
                    <button
                      type="button"
                      aria-label={`ลบรูปภาพ ${index + 1}`}
                      onClick={() => removeImage(index)}
                      disabled={busy}
                    >
                      <X />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
        <aside>
          <div className="tips-card">
            <div>
              <Lightbulb />
            </div>
            <h3>เคล็ดลับการแจ้งปัญหา</h3>
            <ul>
              <li>ใช้หัวข้อที่ชัดเจนและเฉพาะเจาะจง</li>
              <li>อธิบายผลกระทบด้านความปลอดภัย</li>
              <li>ตรวจสอบพื้นที่ให้ถูกต้อง</li>
            </ul>
          </div>
          <div className="submit-card">
            <p>การส่งข้อมูลหมายถึงคุณยืนยันว่ารายงานนี้เป็นไปตามแนวทางชุมชน</p>
            <Button
              type="submit"
              icon={<FileText />}
              disabled={busy || !categories.length}
            >
              {busy ? "กำลังอัปโหลดและส่งรายงาน..." : "ส่งรายงาน"}
            </Button>
          </div>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="form-success">
              {message}
            </p>
          )}
        </aside>
      </form>
    </DashboardLayout>
  );
}
function AnalyticsPage() {
  const [exportError, setExportError] = useState("");
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [analyticsError, setAnalyticsError] = useState("");
  useEffect(() => {
    apiRequest<{ analytics: AnalyticsData }>("/admin/analytics")
      .then(({ analytics: result }) => setAnalytics(result))
      .catch((e) =>
        setAnalyticsError(
          e instanceof Error ? e.message : "โหลดข้อมูลวิเคราะห์ไม่สำเร็จ",
        ),
      );
  }, []);
  const exportReport = async () => {
    try {
      const { issues } = await apiRequest<{ issues: any[] }>("/issues");
      const rows = [
        [
          "เลขที่รายงาน",
          "หัวข้อ",
          "หมวดหมู่",
          "พื้นที่",
          "สถานะ",
          "ความสำคัญ",
          "วันที่",
        ],
        ...issues.map((x) => [
          x.referenceNo,
          x.title,
          x.category?.name || "",
          x.location,
          x.status,
          x.priority,
          new Date(x.createdAt).toISOString(),
        ]),
      ];
      const csv =
        "\uFEFF" +
        rows
          .map((r) =>
            r
              .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
              .join(","),
          )
          .join("\n");
      const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "fixmycommunity-reports.csv";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportError("");
    } catch (e) {
      setExportError(e instanceof Error ? e.message : "ส่งออกรายงานไม่สำเร็จ");
    }
  };
  return (
    <DashboardLayout role="admin">
      <PageHeader
        title="การวิเคราะห์แพลตฟอร์ม"
        desc="วิเคราะห์แนวโน้มรายงาน เวลาตอบสนอง และประสิทธิภาพของทีม"
        action={
          <Button variant="secondary" icon={<Upload />} onClick={exportReport}>
            ส่งออกรายงาน CSV
          </Button>
        }
      />
      {exportError && <p className="form-error">{exportError}</p>}
      {analyticsError && <p role="alert" className="form-error">{analyticsError}</p>}
      <div className="stat-grid compact">
        {[
          [
            "รายงานทั้งหมด",
            analytics?.overview.total.toLocaleString("th-TH") ?? "—",
            "ข้อมูลปัจจุบัน",
            FileText,
            "blue",
          ],
          [
            "อัตราการแก้ไข",
            analytics ? `${analytics.overview.resolutionRate.toFixed(1)}%` : "—",
            "แก้ไขแล้ว ÷ รายงานทั้งหมด",
            TrendingUp,
            "green",
          ],
          [
            "เวลาแก้ไขเฉลี่ย",
            analytics?.overview.averageResolutionDays === null
              ? "ไม่มีข้อมูล"
              : analytics
                ? `${analytics.overview.averageResolutionDays.toFixed(1)} วัน`
                : "—",
            "อิงจากบันทึกการปิดงาน",
            Clock3,
            "purple",
          ],
          [
            "รายงานที่รอตรวจสอบ",
            analytics?.overview.pending.toLocaleString("th-TH") ?? "—",
            "ข้อมูลปัจจุบัน",
            AlertTriangle,
            "amber",
          ],
        ].map((data) => (
          <StatCard
            key={String(data[0])}
            data={data as [string, string, string, typeof FileText, string]}
          />
        ))}
      </div>
      <div className="analytics-full">
        <AnalyticsOverview />
        <Card title="ประสิทธิภาพเจ้าหน้าที่">
          <div className="staff-performance">
            {(analytics?.staffPerformance || []).map((staff) => {
              const maxResolved = Math.max(
                1,
                ...(analytics?.staffPerformance.map((item) => item.resolved) || []),
              );
              return (
              <div key={staff.id}>
                <div>
                  <span className="avatar">
                    {staff.name
                      .split(" ")
                      .map((y) => y[0])
                      .join("")}
                  </span>
                  <b>{staff.name}</b>
                </div>
                <span>{staff.resolved} งานที่ปิดแล้ว</span>
                <i>
                  <b style={{ width: `${(staff.resolved / maxResolved) * 100}%` }} />
                </i>
                <strong>{staff.resolved}</strong>
              </div>
              );
            })}
            {analytics && !analytics.staffPerformance.length && (
              <p className="muted">ยังไม่มีบันทึกงานที่เจ้าหน้าที่ปิดสำเร็จ</p>
            )}
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
}

function StaffWorkPanel({
  issueId,
  initialStatus,
  onUpdated,
}: {
  issueId: string;
  initialStatus: string;
  onUpdated: () => Promise<void>;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const save = async (nextStatus = status) => {
    if (!issueId) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest(`/issues/${issueId}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: nextStatus,
          note: note || "อัปเดตความคืบหน้าโดยเจ้าหน้าที่",
        }),
      });
      await onUpdated();
      setStatus(nextStatus);
      setMessage("บันทึกความคืบหน้าแล้ว");
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="อัปเดตความคืบหน้างาน">
      <div className="form-grid">
        <label className="field">
          <span>สถานะ</span>
          <div className="select-wrap">
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="UNDER_REVIEW">กำลังตรวจสอบ</option>
              <option value="IN_PROGRESS">กำลังดำเนินการ</option>
              <option value="RESOLVED">แก้ไขแล้ว</option>
            </select>
            <ChevronDown />
          </div>
        </label>
        <label className="field">
          <span>บันทึกการทำงาน</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="เพิ่มบันทึกความคืบหน้า"
          />
        </label>
      </div>
      <p className="muted">
        หน้านี้บันทึกสถานะและข้อความได้ แต่ยังไม่รองรับการแนบรูปหลักฐานการทำงาน
      </p>
      <div className="form-actions">
        <Button variant="secondary" disabled={busy} onClick={() => save()}>
          อัปเดตความคืบหน้า
        </Button>
        <Button disabled={busy} onClick={() => save("RESOLVED")}>
          ส่งผลการแก้ไข
        </Button>
      </div>
      {message && <p className="form-success">{message}</p>}
      {error && <p className="form-error">{error}</p>}
    </Card>
  );
}
function Card({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card">
      <div className="card-head">
        <h3>{title}</h3>
        {action}
      </div>
      <div className="card-content">{children}</div>
    </section>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-row">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
function getRole(path: string): Role {
  return path.startsWith("/admin")
    ? "admin"
    : path.startsWith("/staff")
      ? "staff"
      : "citizen";
}

export function AppScreen() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const role = getRole(pathname);
  useEffect(() => {
    const protectedPath = /^\/(citizen|staff|admin)\//.test(pathname);
    if (!protectedPath) return;
    const token = localStorage.getItem("fmc_token");
    if (!token) {
      navigate("/login");
      return;
    }
    apiRequest<{ user: { role: string } }>("/auth/me")
      .then(({ user }) => {
        const expected =
          user.role === "ADMIN"
            ? "admin"
            : user.role === "STAFF"
              ? "staff"
              : "citizen";
        if (expected !== role) navigate(`/${expected}/dashboard`);
      })
      .catch(() => {
        localStorage.removeItem("fmc_token");
        navigate("/login");
      });
  }, [pathname, role, navigate]);
  const component = useMemo(() => {
    if (pathname === "/") return <HomePage />;
    if (pathname === "/login") return <AuthPage />;
    if (pathname === "/register") return <AuthPage register />;
    if (pathname === "/issues") return <IssuesPage />;
    if (pathname.startsWith("/issues/")) return <IssueDetail />;
    if (pathname.endsWith("/dashboard")) return <Dashboard role={role} />;
    if (pathname === "/citizen/issues/create") return <CreateIssuePage />;
    if (pathname.endsWith("/notifications"))
      return <NotificationsPage role={role} />;
    if (pathname.endsWith("/profile")) return <ProfilePage role={role} />;
    if (pathname === "/admin/analytics") return <AnalyticsPage />;
    if (pathname === "/admin/users")
      return <ListingPage role="admin" type="users" />;
    if (pathname === "/admin/staff")
      return <ListingPage role="admin" type="staff" />;
    if (pathname === "/admin/categories")
      return <ListingPage role="admin" type="categories" />;
    if (pathname === "/admin/logs")
      return <ListingPage role="admin" type="logs" />;
    if (pathname === "/staff/history")
      return <ListingPage role="staff" type="history" />;
    if (pathname.match(/^\/(citizen|staff|admin)\/issues\/[^/]+$/))
      return (
        <DashboardLayout role={role}>
          <IssueDetail dashboard role={role} />
        </DashboardLayout>
      );
    if (pathname.match(/^\/(citizen|staff|admin)\/issues$/))
      return <ListingPage role={role} type="issues" />;
    return <HomePage />;
  }, [pathname, role]);
  return <>{component}</>;
}
