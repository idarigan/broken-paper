import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { LogOut, PenLine, Shield, User as UserIcon } from "lucide-react";
import {
  BackToTop,
  Button,
  Callout,
  Footer,
  IconButton,
  Navbar,
  NoiseOverlay,
  SearchDialog,
  SearchTrigger,
  ThemeChanger,
} from "dara-ui";
import { api } from "../lib/api";
import { useStore } from "../lib/store";
import { can } from "../lib/utils";
import type { Paged, PostSummary } from "../../shared/types";

// ============================================
// ROUTING
// ============================================

// Dara UI renders plain anchors, so internal ones are routed here
const useLinkRouting = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as Element).closest("a");
      if (!anchor?.getAttribute("href") || anchor.target) return;

      const url = new URL(anchor.href);
      if (url.origin !== window.location.origin || url.pathname.startsWith("/api/")) return;
      if (url.hash && url.pathname === window.location.pathname) return;

      event.preventDefault();
      navigate(url.pathname + url.search + url.hash);
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [navigate]);
};

const searchPosts = async (query: string) => {
  if (query.trim().length < 2) return [];
  const result = await api<Paged<PostSummary>>(`/posts?q=${encodeURIComponent(query)}`);

  return result.items.map((post) => ({
    id: post.id,
    title: post.title,
    description: post.excerpt,
    category: post.category?.name,
    href: `/article/${post.slug}`,
    keywords: [query],
  }));
};

// ============================================
// LAYOUT
// ============================================
const Layout = () => {
  const { user, site, siteError, refreshUser } = useStore();
  const [searching, setSearching] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useLinkRouting();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  const settings = site?.settings;
  const name = settings?.name ?? "Broken Paper";
  const [first, ...rest] = name.split(" ");

  useEffect(() => {
    if (!pathname.startsWith("/article/")) document.title = name;
  }, [name, pathname]);

  const sections = (site?.categories ?? []).map((category) => ({
    label: category.name,
    href: `/category/${category.slug}`,
    active: pathname === `/category/${category.slug}`,
  }));

  const signOut = async () => {
    await api("/auth/logout", "POST");
    await refreshUser();
    navigate("/");
  };

  const account = user ? (
    <div className="row nav-extra" style={{ gap: 4, flexWrap: "nowrap" }}>
      {can(user, "author") && (
        <IconButton size="sm" label="Studio" icon={<PenLine size={16} />} onClick={() => navigate("/studio")} />
      )}
      {can(user, "editor") && (
        <IconButton size="sm" label="Admin" icon={<Shield size={16} />} onClick={() => navigate("/admin")} />
      )}
      <IconButton size="sm" label="My account" icon={<UserIcon size={16} />} onClick={() => navigate("/account")} />
      <IconButton size="sm" label="Sign out" icon={<LogOut size={16} />} onClick={signOut} />
    </div>
  ) : (
    <Button size="sm" className="nav-extra" onClick={() => navigate("/login")}>
      Sign in
    </Button>
  );

  const drawerAccount = (
    <div className="drawer-account row">
      {user ? (
        <>
          <Button size="sm" variant="outline" onClick={() => navigate("/account")}>My account</Button>
          {can(user, "author") && (
            <Button size="sm" variant="outline" onClick={() => navigate("/studio")}>Studio</Button>
          )}
          {can(user, "editor") && (
            <Button size="sm" variant="outline" onClick={() => navigate("/admin")}>Admin</Button>
          )}
          <Button size="sm" variant="outline" onClick={signOut}>Sign out</Button>
        </>
      ) : (
        <Button size="sm" onClick={() => navigate("/login")}>Sign in</Button>
      )}
    </div>
  );

  return (
    <>
      <NoiseOverlay />

      {/* ===== Header ===== */}
      <Navbar
        brand={
          <span className="brand">
            {first} <em>{rest.join(" ")}</em>
          </span>
        }
        links={sections.slice(0, 4)}
        showSecondaryNav
        secondaryLinks={[
          ...sections.slice(4),
          { label: "Latest", href: "/latest" },
          { label: "Trending", href: "/trending" },
          { label: "Front page", href: "/front-page" },
          { label: "Authors", href: "/authors" },
          { label: "Contact", href: "/contact" },
        ]}
        showSearch={false}
        drawerTop={drawerAccount}
        showThemeChanger
        themeChanger={<ThemeChanger iconOnly size="sm" />}
        rightContent={
          <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
            <SearchTrigger compact onClick={() => setSearching(true)} />
            {account}
          </div>
        }
      />

      <SearchDialog
        open={searching}
        onOpenChange={setSearching}
        onSearch={searchPosts}
        navigate={(href) => navigate(href)}
        placeholder="Search the archive..."
      />

      {/* ===== Content ===== */}
      <main className="page">
        <div className="shell">
          {siteError && <Callout variant="danger">{siteError}</Callout>}
          {settings?.announcement && <Callout variant="info">{settings.announcement}</Callout>}
          <Outlet />
        </div>
      </main>

      {/* ===== Footer ===== */}
      <Footer
        brand={<span className="brand">{name}</span>}
        tagline={settings?.description}
        columns={[
          { title: "Sections", links: sections.map(({ label, href }) => ({ label, href })) },
          {
            title: "Magazine",
            links: [
              ...(site?.pages ?? []).map((page) => ({ label: page.title, href: `/page/${page.slug}` })),
              { label: "Contact", href: "/contact" },
              { label: "Authors", href: "/authors" },
              { label: "RSS feed", href: "/api/rss.xml" },
            ],
          },
        ]}
        social={
          <div className="row">
            {settings?.social.map((link) => (
              <a key={link.url} href={link.url} target="_blank" rel="noreferrer" className="muted">
                {link.platform}
              </a>
            ))}
          </div>
        }
        bottomBar={
          <div className="row row-between muted" style={{ width: "100%" }}>
            <span>© {new Date().getFullYear()} {name}</span>
            <span>{settings?.footerNote}</span>
            <Link to="/front-page">Read today's front page</Link>
          </div>
        }
      />
      <BackToTop />
    </>
  );
};

export default Layout;
