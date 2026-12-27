import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router";
import {
  FileText,
  Folder,
  Image,
  Inbox,
  LayoutDashboard,
  MessageSquare,
  PenLine,
  PieChart,
  Settings as SettingsIcon,
  StickyNote,
  Users as UsersIcon,
} from "lucide-react";
import { EmptyState, Sidebar, type SidebarItem } from "dara-ui";
import { useStore } from "../lib/store";
import { can } from "../lib/utils";
import { Loading } from "../components/Paper";
import Stories from "./Stories";
import Editor from "./Editor";
import { MediaPage } from "./Media";
import Dashboard from "./Dashboard";
import Taxonomy from "./Taxonomy";
import { Comments, Messages, Subscribers } from "./Inbox";
import Users from "./Users";
import Pages from "./Pages";
import Polls from "./Polls";
import Settings from "./Settings";

const Panel = ({ area }: { area: "studio" | "admin" }) => {
  const { user, ready } = useStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (!can(user, area === "admin" ? "editor" : "author")) {
    return (
      <EmptyState
        variant="error"
        title="Staff only"
        description="Ask an admin to make you an author."
        homeHref="/"
      />
    );
  }

  const link = (path: string, label: string, icon: React.ReactNode): SidebarItem => ({
    id: path,
    label,
    icon,
    onClick: () => navigate(path),
  });

  const groups = [
    {
      label: "Studio",
      items: [
        link("/studio", "Stories", <FileText size={18} />),
        link("/studio/new", "Write", <PenLine size={18} />),
        link("/studio/media", "Media", <Image size={18} />),
      ],
    },
    ...(can(user, "editor")
      ? [
          {
            label: "Newsroom",
            items: [
              link("/admin", "Dashboard", <LayoutDashboard size={18} />),
              link("/admin/taxonomy", "Sections", <Folder size={18} />),
              link("/admin/comments", "Comments", <MessageSquare size={18} />),
              link("/admin/pages", "Pages", <StickyNote size={18} />),
              link("/admin/polls", "Polls", <PieChart size={18} />),
              link("/admin/messages", "Letters", <Inbox size={18} />),
              ...(can(user, "admin")
                ? [
                    link("/admin/users", "People", <UsersIcon size={18} />),
                    link("/admin/subscribers", "Subscribers", <Inbox size={18} />),
                    link("/admin/settings", "Settings", <SettingsIcon size={18} />),
                  ]
                : []),
            ],
          },
        ]
      : []),
  ];

  return (
    <div className="panel">
      <div className="panel-nav">
        <Sidebar
          groups={groups}
          activeItemId={pathname.replace(/\/$/, "")}
          mobileBreakpoint={900}
          height="100%"
        />
      </div>

      <div className="panel-body">
        {area === "studio" ? (
          <Routes>
            <Route index element={<Stories />} />
            <Route path="new" element={<Editor />} />
            <Route path="edit/:id" element={<Editor />} />
            <Route path="media" element={<MediaPage />} />
          </Routes>
        ) : (
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="taxonomy" element={<Taxonomy />} />
            <Route path="comments" element={<Comments />} />
            <Route path="pages" element={<Pages />} />
            <Route path="polls" element={<Polls />} />
            <Route path="messages" element={<Messages />} />
            {can(user, "admin") && (
              <>
                <Route path="users" element={<Users />} />
                <Route path="subscribers" element={<Subscribers />} />
                <Route path="settings" element={<Settings />} />
              </>
            )}
          </Routes>
        )}
      </div>
    </div>
  );
};

export default Panel;
