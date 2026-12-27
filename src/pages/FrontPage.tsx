import { Link } from "react-router";
import { Printer } from "lucide-react";
import { Button } from "dara-ui";
import { useApi } from "../lib/api";
import { useStore } from "../lib/store";
import { Failed, Loading } from "../components/Paper";
import type { HomePayload } from "../../shared/types";

// Today's stories typeset as a printable newspaper
const FrontPage = () => {
  const { site } = useStore();
  const { data, error } = useApi<HomePayload>("/home");

  if (error) return <Failed message={error} />;
  if (!data || !site) return <Loading />;

  return (
    <div className="stack">
      <div className="row no-print" style={{ justifyContent: "flex-end" }}>
        <Button variant="outline" leftIcon={<Printer size={16} />} onClick={() => window.print()}>
          Print this edition
        </Button>
      </div>

      <div className="broadsheet">
        <h1>{site.settings.name}</h1>
        <div className="dateline">
          <span>{site.settings.issueLabel}</span>
          <span>{site.settings.tagline}</span>
          <span>{new Intl.DateTimeFormat("en-US", { dateStyle: "full" }).format(new Date())}</span>
        </div>

        <div className="columns">
          {data.latest.map((post, index) => (
            <article key={post.id}>
              {index === 0 && post.cover && <img src={post.cover} alt="" />}
              <h2 style={{ fontSize: index === 0 ? "1.8rem" : "1.2rem" }}>
                <Link to={`/article/${post.slug}`}>{post.title}</Link>
              </h2>
              <p><small>By {post.author.name}</small></p>
              <p>{post.excerpt}</p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};

export default FrontPage;
