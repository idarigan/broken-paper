import { useState } from "react";
import { Link, Navigate } from "react-router";
import { Trash2 } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  IconButton,
  Input,
  Tabs,
  Textarea,
  useToast,
} from "dara-ui";
import { api, useApi } from "../lib/api";
import { useStore } from "../lib/store";
import { initials, upload } from "../lib/utils";
import { Story } from "../components/Cards";
import { Loading } from "../components/Paper";
import type { PostSummary, User } from "../../shared/types";

interface Library {
  saved: PostSummary[];
  following: PostSummary[];
  clippings: { id: string; quote: string; slug: string; title: string }[];
}

// ============================================
// PROFILE
// ============================================
const Profile = ({ user }: { user: User }) => {
  const [form, setForm] = useState({
    name: user.name,
    bio: user.bio,
    avatar: user.avatar,
    website: user.website,
  });
  const [passwords, setPasswords] = useState({ current: "", next: "" });
  const { refreshUser } = useStore();
  const toast = useToast();
  const report = (error: Error) => toast.error(error.message);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    await api("/auth/me", "PATCH", form).then(async () => {
      await refreshUser();
      toast.success("Profile saved");
    }, report);
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    await api("/auth/password", "PATCH", passwords).then(() => {
      setPasswords({ current: "", next: "" });
      toast.success("Password changed");
    }, report);
  };

  // Readers cannot reach the media library, so their picture stays a link
  const canUpload = user.role !== "reader";

  return (
    <div className="lead">
      <form className="stack" onSubmit={save}>
        <Input label="Name" fullWidth value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Textarea label="Bio" fullWidth maxLength={400} showCount value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        <Input label="Website" type="url" fullWidth value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
        <Input label="Picture link" fullWidth value={form.avatar} onChange={(e) => setForm({ ...form, avatar: e.target.value })} />
        {canUpload && (
          <input
            type="file"
            accept="image/*"
            aria-label="Upload picture"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload(file).then(({ url }) => setForm({ ...form, avatar: url }), report);
            }}
          />
        )}
        <Button type="submit">Save profile</Button>
      </form>

      <form className="stack" onSubmit={changePassword}>
        <h2>Change password</h2>
        <Input label="Current password" type="password" fullWidth value={passwords.current} onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} />
        <Input label="New password" type="password" minLength={8} fullWidth value={passwords.next} onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} />
        <Button type="submit" variant="outline">Update password</Button>
      </form>
    </div>
  );
};

// ============================================
// ACCOUNT
// ============================================
const Account = () => {
  const { user, ready } = useStore();
  const library = useApi<Library>(user ? "/library" : null);
  const toast = useToast();

  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;

  const stories = (posts: PostSummary[] | undefined, empty: string) =>
    posts?.length ? (
      <div className="grid">
        {posts.map((post) => <Story key={post.id} post={post} />)}
      </div>
    ) : (
      <EmptyState title={empty} />
    );

  const remove = (id: string) =>
    api(`/clippings/${id}`, "DELETE").then(library.reload, (error: Error) =>
      toast.error(error.message),
    );

  return (
    <div className="stack">
      <div className="row">
        <Avatar size="xl" src={user.avatar || undefined} fallbackText={initials(user.name)} alt={user.name} />
        <div>
          <h1>{user.name}</h1>
          <Badge>{user.role}</Badge>
        </div>
      </div>

      <Tabs
        items={[
          {
            label: "Shelf",
            value: "saved",
            content: stories(library.data?.saved, "Your shelf is empty"),
          },
          {
            label: "Clippings",
            value: "clippings",
            content: library.data?.clippings.length ? (
              <div className="grid">
                {library.data.clippings.map((clip) => (
                  <figure key={clip.id} className="clipping">
                    <blockquote>“{clip.quote}”</blockquote>
                    <figcaption className="row row-between muted">
                      <Link to={`/article/${clip.slug}`}>{clip.title}</Link>
                      <IconButton size="sm" variant="ghost" label="Delete clipping" icon={<Trash2 size={14} />} onClick={() => remove(clip.id)} />
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <EmptyState title="No clippings yet" description="Select a sentence in any story to keep it." />
            ),
          },
          {
            label: "Following",
            value: "following",
            content: stories(library.data?.following, "Follow an author to fill this"),
          },
          { label: "Profile", value: "profile", content: <Profile user={user} /> },
        ]}
      />
    </div>
  );
};

export default Account;
