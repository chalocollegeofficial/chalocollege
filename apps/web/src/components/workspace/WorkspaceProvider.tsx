"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  LayoutDashboard,
  UsersRound,
  ContactRound,
  SearchCheck,
  Code2,
  ArrowUpRight,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { CurrentUser } from "@/lib/types";
import { Brand } from "@/components/public/Brand";

const Context = createContext<{
  user: CurrentUser;
  refreshUser: () => Promise<void>;
} | null>(null);
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("Workspace context is missing");
  return value;
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const refreshUser = useCallback(async () => {
    try {
      setUser(await api<CurrentUser>("auth/me/"));
      setError("");
    } catch (error) {
      setError(errorMessage(error));
      router.replace("/login");
    }
  }, [router]);
  useEffect(() => {
    let cancelled = false;
    api<CurrentUser>("auth/me/")
      .then((user) => {
        if (!cancelled) setUser(user);
      })
      .catch((error) => {
        if (!cancelled) {
          setError(errorMessage(error));
          router.replace("/login");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [router]);
  async function signOut() {
    try {
      await api("auth/logout/", { method: "POST" });
      router.replace("/login");
    } catch (error) {
      setError(errorMessage(error));
    }
  }
  if (!user)
    return (
      <main id="main-content" className="login-page">
        <div className="panel">
          <span className="eyebrow">Aao College workspace</span>
          <h1>Opening your workspace…</h1>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
        </div>
      </main>
    );
  const can = (permission: string) => user.capabilities.includes(permission);
  const navigation = [
    {
      href: "/dashboard",
      label: "Overview",
      icon: LayoutDashboard,
      visible: true,
    },
    {
      href: "/dashboard/crm",
      label: "CRM & follow-ups",
      icon: ContactRound,
      visible: can("leads.view_all") || can("leads.view_assigned"),
    },
    {
      href: "/dashboard/seo",
      label: "Blogs & backlinks",
      icon: SearchCheck,
      visible: user.role !== "digital_marketing" && (can("content.view") || can("seo.view") || can("backlinks.manage")),
    },
    {
      href: "/dashboard/marketing",
      label: "Digital Marketing",
      icon: LayoutDashboard,
      visible: ["admin", "developer", "digital_marketing"].includes(user.role) && can("content.view"),
    },
    {
      href: "/dashboard/promotions",
      label: "Sponsored placements",
      icon: ArrowUpRight,
      visible: can("promotions.manage"),
    },
    {
      href: "/dashboard/admin",
      label: "Team & permissions",
      icon: UsersRound,
      visible: can("team.manage") || can("roles.manage"),
    },
    {
      href: "/dashboard/developer",
      label: "Developer",
      icon: Code2,
      visible: can("system.view"),
    },
  ].filter((item) => item.visible);
  return (
    <Context.Provider value={{ user, refreshUser }}>
      <div className="workspace">
        <button
          className="workspace-menu icon-button"
          aria-label={
            open ? "Close workspace navigation" : "Open workspace navigation"
          }
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X /> : <Menu />}
        </button>
        {open && (
          <button
            className="sidebar-backdrop"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          />
        )}
        <aside className={`workspace-sidebar ${open ? "is-open" : ""}`}>
          <Link
            href="/"
            className="brand workspace-brand"
            aria-label="Aao College home"
          >
            <Brand />
          </Link>
          <span className="sidebar-section-label">YOUR WORKSPACE</span>
          <nav aria-label="Workspace navigation">
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={pathname === item.href ? "active" : ""}
              >
                <item.icon size={18} />
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <Link href="/" className="website-link">
              Open website <ArrowUpRight size={16} />
            </Link>
            <div className="user-summary">
              <span className="avatar">
                {user.name.slice(0, 2).toUpperCase()}
              </span>
              <div>
                <strong>{user.name}</strong>
                <span>{user.role.toUpperCase()}</span>
              </div>
              <button
                className="icon-button"
                onClick={signOut}
                aria-label="Sign out"
              >
                <LogOut size={17} />
              </button>
            </div>
          </div>
        </aside>
        <div className="workspace-main">
          <header className="workspace-topbar">
            <span>
              Admissions workspace <span className="topbar-slash">/</span>{" "}
              <strong>
                {navigation.find((item) => item.href === pathname)?.label ||
                  "Overview"}
              </strong>
            </span>
            <span className="workspace-access">
              <span /> {user.role.toUpperCase()} ACCESS
            </span>
          </header>
          <main id="main-content" className="workspace-content">
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {children}
          </main>
        </div>
      </div>
    </Context.Provider>
  );
}
