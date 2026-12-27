import { useNavigate, useParams } from "react-router";
import { AuthorCard, EmptyState, useToast } from "dara-ui";
import { api, useApi } from "../lib/api";
import { useStore } from "../lib/store";
import { Story } from "../components/Cards";
import { Failed, Loading, SectionTitle } from "../components/Paper";
import type { Author, Paged, PostSummary } from "../../shared/types";

export const Authors = () => {
  const { data, error } = useApi<{ authors: Author[] }>("/authors");

  if (error) return <Failed message={error} />;
  if (!data) return <Loading />;

  return (
    <div className="stack">
      <h1>The people behind the paper</h1>
      <div className="grid">
        {data.authors.map((author) => (
          <AuthorCard
            key={author.id}
            name={author.name}
            avatar={author.avatar || undefined}
            role={author.role}
            bio={author.bio}
            href={`/author/${author.username}`}
            posts={author.posts}
            followers={author.followers}
          />
        ))}
      </div>
    </div>
  );
};

export const AuthorPage = () => {
  const { username } = useParams();
  const { user } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const profile = useApi<{ author: Author & { following: boolean } }>(`/authors/${username}`);
  const posts = useApi<Paged<PostSummary>>(`/posts?author=${username}`);
  const author = profile.data?.author;

  if (profile.error) return <EmptyState variant="notFound" title={profile.error} homeHref="/" />;
  if (!author) return <Loading />;

  const follow = (following: boolean) => {
    if (!user) return navigate("/login");
    api(`/authors/${author.id}/follow`, "POST", { following }).catch((error: Error) =>
      toast.error(error.message),
    );
  };

  return (
    <div className="stack">
      <AuthorCard
        key={author.id}
        name={author.name}
        avatar={author.avatar || undefined}
        role={author.role}
        bio={author.bio}
        links={author.website ? [{ url: author.website, label: "Website" }] : []}
        posts={author.posts}
        followers={author.followers}
        showFollow={user?.id !== author.id}
        defaultFollowing={author.following}
        onFollowChange={follow}
      />
      <SectionTitle title={`Stories by ${author.name}`} />
      <div className="grid">
        {posts.data?.items.map((post) => <Story key={post.id} post={post} />)}
      </div>
    </div>
  );
};
