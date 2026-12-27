import { useState } from "react";
import { Link } from "react-router";
import {
  Button,
  Card,
  NewsletterCTA,
  Progress,
  Radio,
  Tag,
  useToast,
} from "dara-ui";
import { api, useApi } from "../lib/api";
import { useStore } from "../lib/store";
import type { AsidePayload, Poll } from "../../shared/types";

// ============================================
// POLL
// ============================================
const PollCard = ({ initial }: { initial: Poll }) => {
  const [poll, setPoll] = useState(initial);
  const [choice, setChoice] = useState("");
  const toast = useToast();
  const total = poll.options.reduce((sum, o) => sum + o.votes, 0);

  const vote = () =>
    api<{ poll: Poll }>(`/polls/${choice}/vote`, "POST").then(
      (result) => setPoll(result.poll),
      (error: Error) => toast.error(error.message),
    );

  return (
    <Card>
      <div className="stack">
        <h3>{poll.question}</h3>
        {poll.voted ? (
          poll.options.map((option) => (
            <div key={option.id}>
              <span className="muted">{option.label}</span>
              <Progress value={option.votes} max={total || 1} size="sm" showLabel />
            </div>
          ))
        ) : (
          <>
            {poll.options.map((option) => (
              <Radio
                key={option.id}
                name={poll.id}
                label={option.label}
                checked={choice === option.id}
                onChange={() => setChoice(option.id)}
              />
            ))}
            <Button size="sm" disabled={!choice} onClick={vote}>
              Vote
            </Button>
          </>
        )}
      </div>
    </Card>
  );
};

export const subscribe = async (email: string) => {
  await api("/newsletter", "POST", { email });
};

// ============================================
// SIDEBAR WIDGETS
// ============================================
const Aside = () => {
  const { site } = useStore();
  const { data } = useApi<AsidePayload>("/aside");
  const settings = site?.settings;

  return (
    <aside className="aside">
      <Card>
        <div className="stack">
          <h3>Most read</h3>
          {data?.popular.map((post, index) => (
            <div key={post.id} className="ranked">
              <span className="rank">{index + 1}</span>
              <Link to={`/article/${post.slug}`}>{post.title}</Link>
            </div>
          ))}
        </div>
      </Card>

      {settings?.adImage && (
        <a className="ad" href={settings.adLink || undefined} target="_blank" rel="noreferrer sponsored">
          <span className="muted">Advertisement</span>
          <img src={settings.adImage} alt="Advertisement" />
        </a>
      )}

      {data?.poll && <PollCard key={data.poll.id} initial={data.poll} />}

      {settings?.showNewsletter && (
        <NewsletterCTA
          title="The Sunday scrap"
          description="One letter a week with the stories worth folding."
          onSubscribe={subscribe}
        />
      )}

      {!!data?.tags.length && (
        <Card>
          <div className="stack">
            <h3>Threads</h3>
            <div className="row">
              {data.tags.map((tag) => (
                <Tag key={tag.id} href={`/tag/${tag.slug}`} hash>
                  {tag.name}
                </Tag>
              ))}
            </div>
          </div>
        </Card>
      )}

      {!!data?.comments.length && (
        <Card>
          <div className="stack">
            <h3>From the margins</h3>
            {data.comments.map((comment) => (
              <Link key={comment.id} to={`/article/${comment.slug}`}>
                <strong>{comment.name}</strong>
                <span className="muted"> on {comment.title}</span>
                <p className="muted">{comment.body.slice(0, 90)}</p>
              </Link>
            ))}
          </div>
        </Card>
      )}

      {!!settings?.social.length && (
        <div className="row">
          {settings.social.map((link) => (
            <Button key={link.url} as="a" href={link.url} target="_blank" rel="noreferrer" size="sm" variant="outline">
              {link.platform}
            </Button>
          ))}
        </div>
      )}
    </aside>
  );
};

export default Aside;
