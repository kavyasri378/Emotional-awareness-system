"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Moon,
  Sun,
  UserCircle2,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

type AppShellProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  headerActions?: ReactNode;
  children: ReactNode;
};

type AppTheme = "light" | "dark";

type NavKey = "dashboard" | "teacher-hub";

type NavItem = {
  key: NavKey;
  href: string;
  label: string;
  icon: LucideIcon;
};

const THEME_STORAGE_KEY = "emotion-aware-theme";

const NAV_ITEMS: NavItem[] = [
  { key: "dashboard", href: "/", label: "Dashboard", icon: LayoutDashboard },
  { key: "teacher-hub", href: "/create-class", label: "Teacher Hub", icon: UsersRound },
];

function isActiveNavItem(key: NavKey, pathname: string) {
  if (key === "dashboard") {
    return pathname === "/";
  }

  if (key === "teacher-hub") {
    return pathname.startsWith("/create-class");
  }

  return false;
}

export default function AppShell({
  eyebrow,
  title,
  subtitle,
  headerActions,
  children,
}: AppShellProps) {
  const pathname = usePathname() ?? "/";

  const [theme, setTheme] = useState<AppTheme>(() => {
    if (typeof window === "undefined") {
      return "light";
    }

    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme === "light" || savedTheme === "dark") {
      return savedTheme;
    }

    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);

    if (typeof window !== "undefined") {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  }, [theme]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const mediaQuery = window.matchMedia("(max-width: 1023px)");
    const applyResponsiveState = (isSmallScreen: boolean) => {
      if (isSmallScreen) {
        setIsSidebarCollapsed(true);
        setIsMobileSidebarOpen(false);
        return;
      }

      setIsSidebarCollapsed(false);
    };

    applyResponsiveState(mediaQuery.matches);
    const handleChange = (event: MediaQueryListEvent) => {
      applyResponsiveState(event.matches);
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, []);

  const navItems = useMemo(
    () =>
      NAV_ITEMS.map((item) => ({
        ...item,
        active: isActiveNavItem(item.key, pathname),
      })),
    [pathname],
  );

  const isLiveSession = pathname.startsWith("/teacher");
  const handleNavigationClick = () => {
    setIsMobileSidebarOpen(false);
  };

  const handleSidebarToggle = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setIsMobileSidebarOpen((value) => !value);
      return;
    }

    setIsSidebarCollapsed((value) => !value);
  };

  return (
    <div className="theme-root">
      {isMobileSidebarOpen ? (
        <button
          type="button"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="shell-overlay fixed inset-0 z-40 lg:hidden"
          aria-label="Close navigation drawer"
        />
      ) : null}

      <div className="saas-layout page-fade-in">
        <aside
          className={`saas-sidebar fixed inset-y-0 left-0 z-50 w-[260px] -translate-x-full lg:sticky lg:top-0 lg:z-30 lg:h-screen lg:translate-x-0 ${
            isMobileSidebarOpen ? "translate-x-0" : ""
          } ${isSidebarCollapsed ? "lg:w-[80px]" : "lg:w-[260px]"}`}
        >
          <div className="flex h-full flex-col p-3">
            <div className={`saas-logo ${isSidebarCollapsed ? "lg:justify-center" : ""}`}>
              <div className="saas-logo-mark">EA</div>
              <div className={`${isSidebarCollapsed ? "lg:hidden" : ""}`}>
                <p className="text-sm font-semibold text-[var(--foreground)]">Emotion-Aware</p>
                <p className="text-[11px] text-[var(--muted-foreground)]">AI Analytics Platform</p>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(false)}
                className="app-toolbar-button ml-auto p-2 lg:hidden"
                aria-label="Close menu"
              >
                <X size={16} />
              </button>
            </div>

            <nav className="mt-5 flex-1 space-y-1.5">
              {navItems.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`saas-nav-item ${item.active ? "saas-nav-item-active" : ""} ${
                    isSidebarCollapsed ? "lg:justify-center lg:px-0" : ""
                  }`}
                  title={isSidebarCollapsed ? item.label : undefined}
                  onClick={handleNavigationClick}
                >
                  <span className="saas-nav-icon" aria-hidden="true">
                    <item.icon size={18} />
                  </span>
                  <span className={`${isSidebarCollapsed ? "lg:hidden" : ""}`}>
                    {item.label}
                  </span>
                </Link>
              ))}
            </nav>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="saas-topbar sticky top-0 z-20">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={handleSidebarToggle}
                  className="app-toolbar-button p-2"
                  aria-label={isSidebarCollapsed ? "Open navigation" : "Close navigation"}
                >
                  <X size={18} />
                </button>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                    {eyebrow}
                  </p>
                  <h1 className="truncate text-xl font-semibold tracking-[-0.01em] text-[var(--foreground)]">
                    {title}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {headerActions ? <div className="hidden items-center gap-2 md:flex">{headerActions}</div> : null}

                <button
                  type="button"
                  onClick={() => setTheme((value) => (value === "dark" ? "light" : "dark"))}
                  className="app-toolbar-button inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold"
                  aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                >
                  {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
                  <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>
                </button>

                <span className={`saas-status-pill ${isLiveSession ? "saas-status-live" : "saas-status-idle"}`}>
                  <span className="saas-status-dot" aria-hidden="true" />
                  {isLiveSession ? "Live" : "Inactive"}
                </span>

                <div className="saas-profile" aria-label="Profile placeholder">
                  <UserCircle2 size={18} />
                </div>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="truncate text-sm text-[var(--muted-foreground)]">{subtitle}</p>
              {headerActions ? <div className="flex items-center gap-2 md:hidden">{headerActions}</div> : null}
            </div>
          </header>

          <main className="saas-main flex-1">
            <div className="grid gap-6">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
