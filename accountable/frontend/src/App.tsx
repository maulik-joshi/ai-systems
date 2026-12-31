import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { FormEvent, ReactNode } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  CartesianGrid,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { api } from "./api/client";
import { currentSession } from "./features/auth/auth";
import { SearchBox } from "./features/search/SearchBox";
import { UserMenu } from "./components/UserMenu";
import { formatDate, formatUsd, isLate } from "./lib/format";
import type {
  Activity,
  ActivityInput,
  Contact,
  DashboardData,
  Deal,
  DealStage,
  Organization,
  PipelineData,
} from "./api/types";

type OrganizationDetailData = {
  organization: Organization;
  contacts: Contact[];
  deals: Deal[];
};
type ContactDetailData = {
  contact: Contact & { organization: Organization };
  deals: Deal[];
};
type DealDetailData = { deal: Deal };
type EditableRow = { id: number };
type Attributable = {
  created_by?: string | null;
  updated_by?: string | null;
};
function Attribution({ record }: { record: Attributable }) {
  if (!record.created_by && !record.updated_by) return null;
  return (
    <small className="attribution">
      Added by {record.created_by || "Unknown"} · Last changed by{" "}
      {record.updated_by || "Unknown"}
    </small>
  );
}
export type Theme = "light" | "dark";
export type ThemePreference = Theme | "system";
const THEME_STORAGE_KEY = "accountable-theme";
const themeColors = {
  light: {
    grid: "#e8eef0",
    muted: "#687d84",
    revenue: "#05694f",
    deals: "#118ab2",
  },
  dark: {
    grid: "#1b4652",
    muted: "#9bb0b5",
    revenue: "#56e6b9",
    deals: "#55b7dc",
  },
} as const;
type ThemeContextValue = {
  theme: Theme;
  preference: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  colors: (typeof themeColors)[Theme];
};
const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  preference: "light",
  setTheme: () => undefined,
  colors: themeColors.light,
});

function readTheme(): ThemePreference {
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  return stored === "dark" || stored === "system" || stored === "light"
    ? stored
    : "light";
}

function devicePrefersDark() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>(readTheme);
  const [systemDark, setSystemDark] = useState(devicePrefersDark);
  const setTheme = useCallback((next: ThemePreference) => {
    setPreference(next);
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  }, []);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const theme: Theme =
    preference === "system" ? (systemDark ? "dark" : "light") : preference;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return (
    <ThemeContext.Provider
      value={{
        theme,
        preference,
        setTheme,
        colors: themeColors[theme],
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

function useTheme() {
  return useContext(ThemeContext);
}

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const money = formatUsd;
const dateText = formatDate;
const STAGE_PROBABILITIES: Record<string, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
};
const STAGES: DealStage[] = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
];
const localDateTime = () => new Date().toISOString().slice(0, 16);
const displayedCloseDate = (deal: {
  stage: string;
  expected_close_date: string | null;
  actual_close_date: string | null;
}) =>
  ["Won", "Lost"].includes(deal.stage)
    ? deal.actual_close_date
    : deal.expected_close_date;

function Shell() {
  const { theme, preference, setTheme } = useTheme();
  const session = currentSession();
  return (
    <div className="app" data-theme={theme}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">a</span>Accountable
        </div>
        <nav className="nav" aria-label="Main navigation">
          <p className="nav-label">WORKSPACE</p>
          <NavLink end to="/dashboard">
            Dashboard
          </NavLink>
          <NavLink to="/organizations">Organizations</NavLink>
          <NavLink to="/contacts">Contacts</NavLink>
          <NavLink to="/deals">Deals</NavLink>
          <NavLink to="/pipeline">Pipeline</NavLink>
        </nav>
        <div className="side-note">
          <strong>One good next step</strong>Keep the forecast honest. Move a
          deal when the conversation changes.
        </div>
      </aside>
      <main className="main">
        <div className="shell-topbar">
          <SearchBox />
          <UserMenu
            user={session?.user}
            preference={preference}
            setPreference={setTheme}
          />
        </div>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/organizations" element={<Organizations />} />
          <Route path="/organizations/:id" element={<OrganizationDetail />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/contacts/:id" element={<ContactDetail />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/deals/:id" element={<DealDetail />} />
          <Route path="/pipeline" element={<Pipeline />} />
        </Routes>
      </main>
    </div>
  );
}

function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const reload = useCallback(() => {
    setLoading(true);
    setError("");
    api
      .get<T>(path)
      .then((v) => setData(v))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [path]);
  useEffect(() => {
    void Promise.resolve().then(reload);
  }, [reload]);
  return { data, error, loading, reload };
}

function PageHead({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="topline">
      <div>
        {subtitle && <p className="eyebrow">{subtitle}</p>}
        <h1>{title}</h1>
      </div>
      {action && <div className="actions">{action}</div>}
    </header>
  );
}

export function Dashboard() {
  const { colors } = useTheme();
  const { data, error, loading, reload } = useLoad<DashboardData>("/dashboard");
  if (loading) return <div className="feedback">Loading dashboard</div>;
  if (error) return <div className="feedback error">{error}</div>;
  if (!data) return <div className="feedback">Dashboard is unavailable</div>;
  const s = data.summary;
  const chart = data.months.map((m) => ({
    month: new Date(m.month).toLocaleDateString("en-US", {
      month: "short",
      timeZone: "UTC",
    }),
    revenue: m.revenue_cents / 100,
    deals: m.deals,
  }));
  const stages = data.pipeline;
  const openDealCount = (
    ["New", "Qualified", "Proposal", "Negotiation"] as DealStage[]
  ).reduce((count, stage) => count + stages[stage].count, 0);
  const monthRange = chart.length
    ? `${chart[0].month} to ${chart[chart.length - 1].month}`
    : "";
  return (
    <>
      <PageHead
        title="Sales overview"
        subtitle={new Date().toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        })}
        action={
          <>
            <span className="period">Last 12 months</span>
            <Link className="primary" to="/deals?stage=New">
              + New deal
            </Link>
          </>
        }
      />
      <div className="metrics">
        <Metric
          label="Revenue won"
          value={money(s.won_revenue_cents)}
          note={`${s.won_count} deals closed`}
        />
        <Metric
          label="Open pipeline"
          value={money(s.open_gross_cents)}
          note={`${openDealCount} active deals`}
        />
        <Metric
          label="Expected revenue"
          value={money(s.open_expected_cents)}
          note="Value weighted by deal stage"
          dark
        />
        <Metric
          label="Follow-ups due"
          value={String(data.followups.length).padStart(2, "0")}
          note={`${data.followups.filter((x) => x.overdue).length} overdue`}
        />
      </div>
      <div className="dashboard-grid">
        <div className="left-stack">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Revenue won</h2>
                <span className="sub">
                  Monthly results{monthRange ? `, ${monthRange}` : ""}
                </span>
              </div>
              <div className="chart-key">
                <span className="key">
                  <i className="dot" />
                  Revenue
                </span>
                <span className="key">
                  <i className="dot blue" />
                  Deals won
                </span>
              </div>
            </div>
            {data.months.every(
              (m) => m.revenue_cents === 0 && m.deals === 0,
            ) ? (
              <div className="empty-chart">No won revenue in this period</div>
            ) : (
              <div style={{ height: 210 }}>
                <ResponsiveContainer>
                  <LineChart
                    data={chart}
                    margin={{ top: 8, right: 8, bottom: 0, left: 8 }}
                    aria-label="Monthly revenue and deals won"
                  >
                    <CartesianGrid stroke={colors.grid} vertical={false} />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: colors.muted }}
                    />
                    <YAxis
                      yAxisId="money"
                      width={48}
                      tickFormatter={(value) =>
                        value === 0
                          ? "$0"
                          : `$${Math.round(Number(value) / 1000)}k`
                      }
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: colors.muted }}
                    />
                    <YAxis
                      yAxisId="count"
                      orientation="right"
                      width={32}
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: colors.muted }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--panel)",
                        border: 0,
                        color: "var(--ink)",
                      }}
                      formatter={(value, name) =>
                        name === "Revenue won"
                          ? money(Number(value) * 100)
                          : value
                      }
                    />
                    <Line
                      yAxisId="money"
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue won"
                      stroke={colors.revenue}
                      strokeWidth={3}
                      dot={{ r: 3 }}
                    />
                    <Line
                      yAxisId="count"
                      type="monotone"
                      dataKey="deals"
                      name="Deals won"
                      stroke={colors.deals}
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Sales funnel</h2>
                <span className="sub">Gross value narrows from New to Won</span>
              </div>
            </div>
            <div className="funnel-chart">
              {(
                [
                  "New",
                  "Qualified",
                  "Proposal",
                  "Negotiation",
                  "Won",
                ] as DealStage[]
              ).map((name) => (
                <div
                  className={`funnel-stage ${name.toLowerCase()}`}
                  key={name}
                >
                  <span>{name}</span>
                  <strong>{money(stages[name].gross_cents)}</strong>
                </div>
              ))}
            </div>
            <div className="lost-outcome">
              <span>Lost outcome · gross value</span>
              <strong>{money(data.lost_gross_cents)}</strong>
            </div>
          </section>
        </div>
        <div className="right-stack">
          <section className="panel">
            <div className="panel-head">
              <h2>Follow-ups</h2>
              <button className="text-button" onClick={reload}>
                Refresh
              </button>
            </div>
            {data.followups.length ? (
              data.followups.map((x) => (
                <div className="task" key={x.id}>
                  <i className="activity-mark" />
                  <div className="task-text">
                    <strong>{x.description}</strong>
                    <Attribution record={x} />
                    <div className="task-org">
                      {x.overdue ? "Overdue" : "Upcoming"}
                    </div>
                  </div>
                  <time className={x.overdue ? "task-date late" : "task-date"}>
                    {dateText(x.follow_up_date)}
                  </time>
                  <button
                    className="text-button"
                    onClick={async () => {
                      try {
                        await api.post(`/activities/${x.id}/complete`, {});
                        reload();
                      } catch (e: unknown) {
                        alert(errorMessage(e));
                      }
                    }}
                  >
                    Mark done
                  </button>
                </div>
              ))
            ) : (
              <div className="empty-state">No active follow-ups</div>
            )}
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Recent activity</h2>
              <span className="sub">Latest first</span>
            </div>
            {data.recent.length ? (
              data.recent.map((x, i: number) => (
                <div className="activity" key={`${x.kind}-${x.id}-${i}`}>
                  <i className="activity-mark" />
                  <div className="activity-text">
                    {x.description || `${x.prior_stage} to ${x.new_stage}`}
                    {x.kind === "activity" && <Attribution record={x} />}
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state">No recent activity</div>
            )}
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Pipeline by stage</h2>
              <span className="sub">Current totals</span>
            </div>
            {(
              ["New", "Qualified", "Proposal", "Negotiation"] as DealStage[]
            ).map((stage) => (
              <div className="stage-summary" key={stage}>
                <span>{stage}</span>
                <strong>
                  {data.pipeline[stage].count} ·{" "}
                  {money(data.pipeline[stage].gross_cents)}
                </strong>
                <small>
                  {data.pipeline[stage].count
                    ? Math.round(
                        (data.pipeline[stage].expected_cents * 100) /
                          data.pipeline[stage].gross_cents,
                      )
                    : STAGE_PROBABILITIES[stage]}
                  % weighted
                </small>
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
function Metric({
  label,
  value,
  note,
  dark = false,
}: {
  label: string;
  value: string;
  note: string;
  dark?: boolean;
}) {
  return (
    <article className={dark ? "metric expected" : "metric"}>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-note">{note}</div>
    </article>
  );
}

type Column<T> = {
  key: string;
  label: string;
  value?: (row: T) => string | number;
  render?: (row: T) => ReactNode;
};
export function Table<T extends { id: number }>({
  rows,
  columns,
  search,
  setSearch,
  onAdd,
  onDelete,
  onEdit,
  onView,
}: {
  rows: T[];
  columns: Column<T>[];
  search: string;
  setSearch: (v: string) => void;
  onAdd: () => void;
  onDelete: (id: number) => void;
  onEdit: (row: T) => void;
  onView: (row: T) => void;
}) {
  const [sort, setSort] = useState<{ key: string; direction: "asc" | "desc" }>({
    key: columns[0]?.key || "",
    direction: "asc",
  });
  const sorted = [...rows].sort((a, b) => {
    const column = columns.find((item) => item.key === sort.key);
    const left = column?.value
      ? column.value(a)
      : (a as unknown as Record<string, unknown>)[sort.key];
    const right = column?.value
      ? column.value(b)
      : (b as unknown as Record<string, unknown>)[sort.key];
    const comparison = String(left ?? "").localeCompare(
      String(right ?? ""),
      undefined,
      { numeric: true, sensitivity: "base" },
    );
    return (sort.direction === "asc" ? comparison : -comparison) || a.id - b.id;
  });
  const changeSort = (key: string) => {
    setSort((current) => ({
      key,
      direction:
        current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  };
  return (
    <section className="panel">
      <div className="table-tools">
        <input
          aria-label="Search"
          placeholder="Search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="primary" onClick={onAdd}>
          + Add
        </button>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  aria-sort={
                    sort.key === c.key
                      ? sort.direction === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button
                    className="sort-button"
                    onClick={() => changeSort(c.key)}
                  >
                    {c.label}
                  </button>
                </th>
              ))}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr key={row.id}>
                {columns.map((c) => (
                  <td key={c.key}>
                    {c.render
                      ? c.render(row)
                      : String(
                          c.value
                            ? c.value(row)
                            : ((row as unknown as Record<string, unknown>)[
                                c.key
                              ] ?? ""),
                        )}
                  </td>
                ))}
                <td className="row-actions">
                  <button onClick={() => onView(row)}>View</button>
                  <button onClick={() => onEdit(row)}>Edit</button>
                  <button className="danger" onClick={() => onDelete(row.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Organizations() {
  const { data, error, loading, reload } =
    useLoad<Organization[]>("/organizations");
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Organization | EditableRow | null>(
    null,
  );
  const [form, setForm] = useState({
    name: "",
    website: "",
    industry: "",
    notes: "",
  });
  const navigate = useNavigate();
  const filtered = (data || []).filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase()),
  );
  const open = useCallback((row: Organization | null) => {
    setEditing(row || { id: 0 });
    setForm(
      row
        ? {
            name: row.name,
            website: row.website || "",
            industry: row.industry || "",
            notes: row.notes || "",
          }
        : { name: "", website: "", industry: "", notes: "" },
    );
  }, []);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("edit");
    if (id && data) {
      const row = data.find((organization) => organization.id === Number(id));
      if (row) {
        void Promise.resolve().then(() => {
          open(row);
          navigate("/organizations", { replace: true });
        });
      }
    }
  }, [location.search, data, navigate, open]);
  const save = async () => {
    if (!editing) return;
    try {
      if (editing.id) await api.put(`/organizations/${editing.id}`, form);
      else await api.post("/organizations", form);
      setEditing(null);
      reload();
    } catch (e: unknown) {
      alert(errorMessage(e));
    }
  };
  const remove = async (id: number) => {
    if (
      !confirm(
        "Delete this organization? Its contacts and deals remain stored but will be hidden.",
      )
    ) {
      return;
    }
    await api.delete(`/organizations/${id}`);
    reload();
  };
  if (loading) return <div className="feedback">Loading organizations</div>;
  if (error) return <div className="feedback error">{error}</div>;
  return (
    <>
      <PageHead
        title="Organizations"
        subtitle="Companies"
        action={
          <button className="primary" onClick={() => open(null)}>
            + New organization
          </button>
        }
      />
      <Table
        rows={filtered}
        columns={[
          { key: "name", label: "Organization" },
          { key: "industry", label: "Industry" },
          {
            key: "attribution",
            label: "Attribution",
            render: (row) => <Attribution record={row} />,
          },
        ]}
        search={search}
        setSearch={setSearch}
        onAdd={() => open(null)}
        onDelete={remove}
        onEdit={open}
        onView={(row) => navigate(`/organizations/${row.id}`)}
      />
      {editing && (
        <div className="modal-backdrop">
          <form
            className="modal"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <h2>{editing.id ? "Edit organization" : "New organization"}</h2>
            <label>
              Name
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              Website
              <input
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
            </label>
            <label>
              Industry
              <input
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
              />
            </label>
            <label>
              Notes
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </label>
            <div className="form-actions">
              <button type="button" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className="primary">Save</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

function OrganizationDetail() {
  const { id } = useParams();
  const { data, error } = useLoad<OrganizationDetailData>(
    `/organizations/${id}`,
  );
  const navigate = useNavigate();
  if (error) return <div className="feedback error">{error}</div>;
  if (!data) return <div className="feedback">Loading</div>;
  const remove = async () => {
    if (
      confirm(
        "Delete this organization? Its contacts and deals will remain stored but hidden.",
      )
    ) {
      await api.delete(`/organizations/${id}`);
      navigate("/organizations");
    }
  };
  return (
    <>
      <PageHead
        title={data.organization.name}
        subtitle="Organization"
        action={
          <>
            <button onClick={() => navigate(`/organizations?edit=${id}`)}>
              Edit
            </button>
            <button className="danger-button" onClick={remove}>
              Delete
            </button>
          </>
        }
      />
      <Attribution record={data.organization} />
      <div className="detail-grid">
        <section className="panel">
          <h2>Contacts</h2>
          {data.contacts.length ? (
            data.contacts.map((x) => (
              <Link className="detail-row" key={x.id} to={`/contacts/${x.id}`}>
                {x.name}
              </Link>
            ))
          ) : (
            <div className="empty-state">No contacts yet</div>
          )}
        </section>
        <section className="panel">
          <h2>Deals</h2>
          {data.deals.length ? (
            data.deals.map((x) => (
              <Link className="detail-row" key={x.id} to={`/deals/${x.id}`}>
                {x.name}
              </Link>
            ))
          ) : (
            <div className="empty-state">No deals yet</div>
          )}
        </section>
      </div>
    </>
  );
}

export function Contacts() {
  const { data, error, loading, reload } = useLoad<Contact[]>("/contacts");
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Contact | EditableRow | null>(null);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    job_title: "",
    organization_id: 1,
    status: "lead",
  });
  const navigate = useNavigate();
  useEffect(() => {
    api.get<Organization[]>("/organizations").then(setOrgs);
  }, []);
  const open = useCallback(
    (row: Contact | null) => {
      setEditing(row || { id: 0 });
      setForm(
        row
          ? {
              name: row.name,
              email: row.email || "",
              phone: row.phone || "",
              job_title: row.job_title || "",
              organization_id: row.organization_id,
              status: row.status,
            }
          : {
              name: "",
              email: "",
              phone: "",
              job_title: "",
              organization_id: orgs[0]?.id || 1,
              status: "lead",
            },
      );
    },
    [orgs],
  );
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("edit");
    if (id && data) {
      const row = data.find((contact) => contact.id === Number(id));
      if (row) {
        void Promise.resolve().then(() => {
          open(row);
          navigate("/contacts", { replace: true });
        });
      }
    }
  }, [location.search, data, navigate, open]);
  const save = async () => {
    if (!editing) return;
    try {
      if (editing.id) await api.put(`/contacts/${editing.id}`, form);
      else await api.post("/contacts", form);
      setEditing(null);
      reload();
    } catch (e: unknown) {
      alert(errorMessage(e));
    }
  };
  const remove = async (id: number) => {
    if (
      confirm(
        "Delete this contact? Its deals will remain, but contact-linked activities will be hidden.",
      )
    ) {
      await api.delete(`/contacts/${id}`);
      reload();
    }
  };
  const filtered = (data || []).filter(
    (r) =>
      r.name.toLowerCase().includes(search.toLowerCase()) &&
      (!status || r.status === status),
  );
  if (loading) return <div className="feedback">Loading contacts</div>;
  if (error) return <div className="feedback error">{error}</div>;
  return (
    <>
      <PageHead
        title="Contacts"
        subtitle="People"
        action={
          <button className="primary" onClick={() => open(null)}>
            + New contact
          </button>
        }
      />
      <section className="panel filter-panel">
        <label>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="lead">Lead</option>
            <option value="qualified">Qualified</option>
            <option value="customer">Customer</option>
          </select>
        </label>
      </section>
      <Table
        rows={filtered}
        columns={[
          { key: "name", label: "Name" },
          {
            key: "organization",
            label: "Organization",
            value: (row) => row.organization?.name || "",
          },
          { key: "status", label: "Status" },
          {
            key: "attribution",
            label: "Attribution",
            render: (row) => <Attribution record={row} />,
          },
        ]}
        search={search}
        setSearch={setSearch}
        onAdd={() => open(null)}
        onDelete={remove}
        onEdit={open}
        onView={(row) => navigate(`/contacts/${row.id}`)}
      />
      {editing && (
        <div className="modal-backdrop">
          <form
            className="modal"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <h2>{editing.id ? "Edit contact" : "New contact"}</h2>
            <label>
              Name
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              Email
              <input
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label>
              Phone
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>
            <label>
              Job title
              <input
                value={form.job_title}
                onChange={(e) =>
                  setForm({ ...form, job_title: e.target.value })
                }
              />
            </label>
            <label>
              Organization
              <select
                value={form.organization_id}
                onChange={(e) =>
                  setForm({ ...form, organization_id: Number(e.target.value) })
                }
              >
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="lead">Lead</option>
                <option value="qualified">Qualified</option>
                <option value="customer">Customer</option>
              </select>
            </label>
            <div className="form-actions">
              <button type="button" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className="primary">Save</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
function ContactDetail() {
  const { id } = useParams();
  const { data, error } = useLoad<ContactDetailData>(`/contacts/${id}`);
  const navigate = useNavigate();
  if (error) return <div className="feedback error">{error}</div>;
  if (!data) return <div className="feedback">Loading</div>;
  const remove = async () => {
    if (
      confirm(
        "Delete this contact? Its deals remain, but contact-linked activities will be hidden.",
      )
    ) {
      await api.delete(`/contacts/${id}`);
      navigate("/contacts");
    }
  };
  return (
    <>
      <PageHead
        title={data.contact.name}
        subtitle="Contact"
        action={
          <>
            <button onClick={() => navigate(`/contacts?edit=${id}`)}>
              Edit
            </button>
            <button className="danger-button" onClick={remove}>
              Delete
            </button>
          </>
        }
      />
      <div className="detail-grid">
        <section className="panel">
          <h2>Details</h2>
          <Attribution record={data.contact} />
          <p>{data.contact.email || "No email"}</p>
          <Link to={`/organizations/${data.contact.organization_id}`}>
            {data.contact.organization.name}
          </Link>
          <p>Status: {data.contact.status}</p>
          <h2>Deals</h2>
          {data.deals.map((deal) => (
            <Link className="detail-row" key={deal.id} to={`/deals/${deal.id}`}>
              {deal.name}
            </Link>
          ))}
        </section>
        <section className="panel">
          <h2>Timeline</h2>
          <Timeline key={`contact-${id}`} entity="contact" id={Number(id)} />
        </section>
      </div>
    </>
  );
}

export function Deals() {
  const { data, error, loading, reload } = useLoad<Deal[]>("/deals");
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Deal | EditableRow | null>(null);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [form, setForm] = useState<{
    name: string;
    organization_id: number;
    primary_contact_id: number | null;
    stage: string;
    value_dollars: number;
    probability: number;
    expected_close_date: string;
  }>({
    name: "",
    organization_id: 1,
    primary_contact_id: 1,
    stage: "New",
    value_dollars: 0,
    probability: 10,
    expected_close_date: "",
  });
  const [formError, setFormError] = useState("");
  const navigate = useNavigate();
  useEffect(() => {
    api.get<Organization[]>("/organizations").then(setOrgs);
    api.get<Contact[]>("/contacts").then(setContacts);
  }, []);
  const open = useCallback(
    (row: Deal | null, stage?: string) => {
      setFormError("");
      setEditing(row || { id: 0 });
      setForm(
        row
          ? {
              name: row.name,
              organization_id: row.organization_id,
              primary_contact_id: row.primary_contact?.id ?? null,
              stage: row.stage,
              value_dollars: row.value_cents / 100,
              probability: row.probability,
              expected_close_date: row.expected_close_date || "",
            }
          : {
              name: "",
              organization_id: orgs[0]?.id || 1,
              primary_contact_id:
                contacts.find((c) => c.organization_id === orgs[0]?.id)?.id ??
                null,
              stage: stage || "New",
              value_dollars: 0,
              probability: stage ? STAGE_PROBABILITIES[stage] : 10,
              expected_close_date: "",
            },
      );
    },
    [contacts, orgs],
  );
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const editId = params.get("edit");
    const stage = params.get("stage");
    if (!data || (!editId && !stage)) return;
    if (editId) {
      const row = data.find((deal) => deal.id === Number(editId));
      if (row) {
        void Promise.resolve().then(() => {
          open(row);
          navigate("/deals", { replace: true });
        });
      }
    } else {
      void Promise.resolve().then(() => {
        open(null, stage || "New");
        navigate("/deals", { replace: true });
      });
    }
  }, [location.search, data, navigate, open]);
  const save = async () => {
    if (!editing) return;
    setFormError("");
    try {
      const payload = {
        ...form,
        expected_close_date: form.expected_close_date || null,
        value_cents: Math.round(Number(form.value_dollars) * 100),
      };
      if (editing.id) await api.put(`/deals/${editing.id}`, payload);
      else await api.post("/deals", payload);
      setEditing(null);
      reload();
    } catch (e: unknown) {
      setFormError(errorMessage(e));
    }
  };
  const remove = async (id: number) => {
    if (
      confirm(
        "Delete this deal? Its activities and stage events will be hidden, but its organization and contacts remain visible.",
      )
    ) {
      await api.delete(`/deals/${id}`);
      reload();
    }
  };
  const filtered = (data || []).filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase()),
  );
  if (loading) return <div className="feedback">Loading deals</div>;
  if (error) return <div className="feedback error">{error}</div>;
  return (
    <>
      <PageHead
        title="Deals"
        subtitle="Opportunities"
        action={
          <button className="primary" onClick={() => open(null)}>
            + New deal
          </button>
        }
      />
      <Table
        rows={filtered}
        columns={[
          { key: "name", label: "Deal" },
          { key: "stage", label: "Stage" },
          {
            key: "organization",
            label: "Organization",
            value: (row) => row.organization?.name || "",
          },
          {
            key: "primary_contact",
            label: "Primary contact",
            value: (row) => row.primary_contact?.name || "Contact unavailable",
          },
          {
            key: "value_cents",
            label: "Value",
            value: (row) => money(row.value_cents),
          },
          {
            key: "probability",
            label: "Probability",
            value: (row) => `${row.probability}%`,
          },
          {
            key: "expected_close_date",
            label: "Close date",
            value: (row) => {
              const closeDate = displayedCloseDate(row);
              return isLate(row.stage, closeDate)
                ? `${dateText(closeDate)} · Late`
                : dateText(closeDate);
            },
          },
          {
            key: "attribution",
            label: "Attribution",
            render: (row) => <Attribution record={row} />,
          },
        ]}
        search={search}
        setSearch={setSearch}
        onAdd={() => open(null)}
        onDelete={remove}
        onEdit={open}
        onView={(row) => navigate(`/deals/${row.id}`)}
      />
      {editing && (
        <div className="modal-backdrop">
          <form
            className="modal"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <h2>{editing.id ? "Edit deal" : "New deal"}</h2>
            {formError && (
              <div role="alert" className="feedback error">
                {formError}
              </div>
            )}
            <label>
              Name
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              Organization
              <select
                value={form.organization_id}
                onChange={(e) => {
                  const organization_id = Number(e.target.value);
                  setForm({
                    ...form,
                    organization_id,
                    primary_contact_id:
                      contacts.find(
                        (c) => c.organization_id === organization_id,
                      )?.id ?? null,
                  });
                }}
              >
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Primary contact
              <select
                value={form.primary_contact_id ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    primary_contact_id: e.target.value
                      ? Number(e.target.value)
                      : null,
                  })
                }
              >
                <option value="">
                  {editing.id ? "Contact unavailable" : "Choose a contact"}
                </option>
                {contacts
                  .filter((c) => c.organization_id === form.organization_id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Stage
              <select
                value={form.stage}
                disabled={Boolean(editing.id)}
                onChange={(e) => {
                  const stage = e.target.value;
                  setForm({
                    ...form,
                    stage,
                    probability: STAGE_PROBABILITIES[stage],
                  });
                }}
              >
                {"New,Qualified,Proposal,Negotiation,Won,Lost"
                  .split(",")
                  .map((s) => (
                    <option key={s}>{s}</option>
                  ))}
              </select>
              {Boolean(editing.id) && (
                <small>Change stage on the pipeline.</small>
              )}
            </label>
            <label>
              Value (USD)
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.value_dollars}
                onChange={(e) =>
                  setForm({ ...form, value_dollars: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Probability (%)
              <input
                type="number"
                min="0"
                max="100"
                value={form.probability}
                onChange={(e) =>
                  setForm({ ...form, probability: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Close date
              <input
                type="date"
                value={form.expected_close_date}
                onChange={(e) =>
                  setForm({ ...form, expected_close_date: e.target.value })
                }
              />
            </label>
            <div className="form-actions">
              <button type="button" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className="primary">Save</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
function DealDetail() {
  const { id } = useParams();
  const { data, error } = useLoad<DealDetailData>(`/deals/${id}`);
  const navigate = useNavigate();
  if (error) return <div className="feedback error">{error}</div>;
  if (!data) return <div className="feedback">Loading</div>;
  const d = data.deal;
  const remove = async () => {
    if (
      confirm(
        "Delete this deal? Its activities and stage history will be hidden.",
      )
    ) {
      await api.delete(`/deals/${id}`);
      navigate("/deals");
    }
  };
  return (
    <>
      <PageHead
        title={d.name}
        subtitle="Deal"
        action={
          <>
            <button onClick={() => navigate(`/deals?edit=${id}`)}>Edit</button>
            <button className="danger-button" onClick={remove}>
              Delete
            </button>
          </>
        }
      />
      <div className="detail-grid">
        <section className="panel">
          <h2>Details</h2>
          <Attribution record={d} />
          <p>
            <strong>Stage:</strong> {d.stage}
          </p>
          <p>
            <strong>Value:</strong> {money(d.value_cents)}
          </p>
          <p>
            <strong>Probability:</strong> {d.probability}%
          </p>
          <p>
            <strong>Organization:</strong>{" "}
            <Link to={`/organizations/${d.organization_id}`}>
              {d.organization?.name}
            </Link>
          </p>
          <p>
            <strong>Primary contact:</strong>{" "}
            {d.primary_contact ? (
              <Link to={`/contacts/${d.primary_contact.id}`}>
                {d.primary_contact.name}
              </Link>
            ) : (
              "Contact unavailable"
            )}
          </p>
          <p>
            <strong>Close date:</strong> {dateText(displayedCloseDate(d))}
          </p>
        </section>
        <section className="panel">
          <h2>Timeline</h2>
          <Timeline key={`deal-${id}`} entity="deal" id={Number(id)} />
        </section>
      </div>
    </>
  );
}

export function Pipeline() {
  const { data, error, loading, reload } = useLoad<PipelineData>("/pipeline");
  const [dragId, setDragId] = useState<number | null>(null);
  const [moveError, setMoveError] = useState("");
  const navigate = useNavigate();
  const move = async (stage: string, position: number, explicitId?: number) => {
    const id = explicitId ?? dragId;
    if (id === null) return;
    setMoveError("");
    try {
      await api.put(`/pipeline/deals/${id}/placement`, { stage, position });
      setDragId(null);
      reload();
    } catch (e: unknown) {
      setDragId(null);
      setMoveError(errorMessage(e));
    }
  };
  if (loading) return <div className="feedback">Loading pipeline</div>;
  if (error) return <div className="feedback error">{error}</div>;
  if (!data) return <div className="feedback">Pipeline is unavailable</div>;
  return (
    <>
      <PageHead
        title="Pipeline"
        subtitle="Sales workspace"
        action={
          <button className="primary" onClick={() => navigate("/deals")}>
            + New deal
          </button>
        }
      />
      {moveError && (
        <div role="alert" className="feedback error">
          {moveError}
        </div>
      )}
      <div className="board-summary">
        <div>
          <span>Open value</span>
          <strong>{money(data.open_gross_cents)}</strong>
        </div>
        <div>
          <span>Expected revenue</span>
          <strong>{money(data.open_expected_cents)}</strong>
        </div>
      </div>
      <div className="board-wrap">
        <div className="board">
          {STAGES.map((stage) => (
            <section
              className={`column ${stage.toLowerCase()}`}
              key={stage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                move(stage, data.stages[stage].deals.length);
              }}
            >
              <div className="column-head">
                <div className="column-title">
                  {stage}
                  <span>{data.stages[stage].count}</span>
                </div>
                <div className="column-meta">
                  <span>{money(data.stages[stage].gross_cents)}</span>
                  <span>
                    {stage === "Won" || stage === "Lost"
                      ? "Closed"
                      : `${data.stages[stage].expected_cents ? money(data.stages[stage].expected_cents) : "$0"} expected · ${STAGE_PROBABILITIES[stage]}%`}
                  </span>
                </div>
                <Link className="add-stage" to={`/deals?stage=${stage}`}>
                  Add deal
                </Link>
              </div>
              {data.stages[stage].deals.map((deal, index: number) => {
                const closeDate = displayedCloseDate(deal);
                return (
                  <article
                    className={`deal-card ${isLate(deal.stage, closeDate) ? "late-deal" : ""}`}
                    draggable
                    key={deal.id}
                    onDragStart={() => setDragId(deal.id)}
                    onDrop={(e) => {
                      e.preventDefault();
                      move(stage, index);
                    }}
                  >
                    <Link to={`/deals/${deal.id}`}>
                      <h3>{deal.name}</h3>
                    </Link>
                    <p>{deal.organization?.name}</p>
                    <div className="deal-line">
                      <b>{money(deal.value_cents)}</b>
                      <span>{deal.probability}%</span>
                    </div>
                    <div className="deal-foot">
                      <span
                        className={
                          isLate(deal.stage, closeDate) ? "late-label" : ""
                        }
                      >
                        {dateText(closeDate)}
                        {isLate(deal.stage, closeDate) ? " · Late" : ""}
                      </span>
                    </div>
                    <Attribution record={deal} />
                    <select
                      aria-label={`Stage for ${deal.name}`}
                      value={deal.stage}
                      onChange={(e) =>
                        move(e.target.value as DealStage, index, deal.id)
                      }
                    >
                      {STAGES.map((option) => (
                        <option
                          key={option}
                          disabled={
                            ["Won", "Lost"].includes(deal.stage) &&
                            option !== deal.stage
                          }
                        >
                          {option}
                        </option>
                      ))}
                    </select>
                    <div className="priority-actions">
                      <button
                        disabled={index === 0}
                        aria-label={`Move ${deal.name} earlier`}
                        onClick={() => move(stage, index - 1, deal.id)}
                      >
                        Move up
                      </button>
                      <button
                        disabled={index === data.stages[stage].deals.length - 1}
                        aria-label={`Move ${deal.name} later`}
                        onClick={() => move(stage, index + 1, deal.id)}
                      >
                        Move down
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}

export function Timeline({
  entity,
  id,
}: {
  entity: "contact" | "deal";
  id: number;
}) {
  const [items, setItems] = useState<
    (Activity & { kind: string; prior_stage?: string; new_stage?: string })[]
  >([]);
  const [related, setRelated] = useState<(Deal | Contact)[]>([]);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    type: "note",
    description: "",
    event_time: localDateTime(),
    follow_up_date: "",
    related_id: "",
  });
  const load = useCallback(
    () =>
      api
        .get<
          (Activity & {
            kind: string;
            prior_stage?: string;
            new_stage?: string;
          })[]
        >(`/activities?${entity}_id=${id}`)
        .then(setItems)
        .catch((e) => setError(e.message)),
    [entity, id],
  );
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const path = entity === "contact" ? "/deals" : "/contacts";
    api
      .get<(Deal | Contact)[]>(path)
      .then(setRelated)
      .catch((e) => setError(e.message));
  }, [entity]);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    try {
      const payload: ActivityInput = {
        type: form.type as Activity["type"],
        description: form.description,
        event_time: new Date(form.event_time).toISOString(),
        follow_up_date: form.follow_up_date || null,
      };
      if (entity === "contact") payload.contact_id = id;
      else payload.deal_id = id;
      if (form.related_id) {
        if (entity === "contact") payload.deal_id = Number(form.related_id);
        else payload.contact_id = Number(form.related_id);
      }
      if (editingId) await api.put(`/activities/${editingId}`, payload);
      else await api.post("/activities", payload);
      setEditingId(null);
      setForm({
        type: "note",
        description: "",
        event_time: localDateTime(),
        follow_up_date: "",
        related_id: "",
      });
      load();
    } catch (e: unknown) {
      setError(errorMessage(e));
    }
  };
  const edit = (activity: Activity) => {
    setEditingId(activity.id);
    setForm({
      type: activity.type,
      description: activity.description,
      event_time: new Date(activity.event_time).toISOString().slice(0, 16),
      follow_up_date: activity.follow_up_date || "",
      related_id: String(
        entity === "contact"
          ? activity.deal_id || ""
          : activity.contact_id || "",
      ),
    });
  };
  const remove = async (aid: number) => {
    if (confirm("Delete this activity?")) {
      try {
        await api.delete(`/activities/${aid}`);
        load();
      } catch (e: unknown) {
        setError(errorMessage(e));
      }
    }
  };
  const complete = async (aid: number) => {
    try {
      await api.post(`/activities/${aid}/complete`, {});
      load();
    } catch (e: unknown) {
      setError(errorMessage(e));
    }
  };
  return (
    <div>
      {error && <div className="feedback error">{error}</div>}
      <form className="activity-form" onSubmit={submit}>
        <label>
          Type
          <select
            value={form.type}
            onChange={(e) =>
              setForm({ ...form, type: e.target.value as Activity["type"] })
            }
          >
            <option value="note">Note</option>
            <option value="call">Call</option>
            <option value="email">Email</option>
          </select>
        </label>
        <label>
          Description
          <input
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </label>
        <label>
          When
          <input
            type="datetime-local"
            value={form.event_time}
            onChange={(e) => setForm({ ...form, event_time: e.target.value })}
          />
        </label>
        <label>
          Follow-up date
          <input
            type="date"
            value={form.follow_up_date}
            onChange={(e) =>
              setForm({ ...form, follow_up_date: e.target.value })
            }
          />
        </label>
        <label>
          {entity === "contact" ? "Also link to deal" : "Also link to contact"}
          <select
            value={form.related_id}
            onChange={(e) => setForm({ ...form, related_id: e.target.value })}
          >
            <option value="">No additional link</option>
            {related.map((record) => (
              <option key={record.id} value={record.id}>
                {record.name}
              </option>
            ))}
          </select>
        </label>
        <div className="activity-actions">
          <button className="primary">
            {editingId ? "Save activity" : "Add activity"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm({
                  type: "note",
                  description: "",
                  event_time: localDateTime(),
                  follow_up_date: "",
                  related_id: "",
                });
              }}
            >
              Cancel edit
            </button>
          )}
        </div>
      </form>
      <div className="timeline">
        {items.map((x, i) => (
          <div className="timeline-item" key={`${x.kind}-${x.id}-${i}`}>
            <div>
              <strong>
                {x.description || `Moved ${x.prior_stage} to ${x.new_stage}`}
              </strong>
              {x.kind === "activity" && <Attribution record={x} />}
              {x.kind === "activity" && x.follow_up_done_at && (
                <small className="completion-note">
                  Follow-up completed{" "}
                  {new Date(x.follow_up_done_at).toLocaleString()}
                </small>
              )}
            </div>
            {x.kind === "activity" && (
              <div className="timeline-actions">
                {x.follow_up_date && !x.follow_up_done_at && (
                  <button
                    className="text-button"
                    onClick={() => complete(x.id)}
                  >
                    Mark done
                  </button>
                )}
                <button className="text-button" onClick={() => edit(x)}>
                  Edit
                </button>
                <button className="text-button" onClick={() => remove(x.id)}>
                  Delete
                </button>
              </div>
            )}
          </div>
        ))}
        {!items.length && <div className="empty-state">No activity yet</div>}
      </div>
    </div>
  );
}

export function AppContent() {
  return <Shell />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}
