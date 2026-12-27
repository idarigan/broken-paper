import { Divider, EmptyState, NewsletterCTA, ScrollReveal } from "dara-ui";
import { useApi } from "../lib/api";
import { useStore } from "../lib/store";
import Aside, { subscribe } from "../components/Aside";
import { Story, StoryCarousel } from "../components/Cards";
import { Failed, Loading, Masthead, SectionTitle, Tear, Ticker } from "../components/Paper";
import type { HomePayload } from "../../shared/types";

type Section = HomePayload["sections"][number];

const CategorySection = ({ category, posts }: Section) => {
  const [first, ...others] = posts;

  return (
    <ScrollReveal animation="fade-up">
      <section>
        <SectionTitle title={category.name} color={category.color} href={`/category/${category.slug}`} />

        {category.layout === "carousel" && <StoryCarousel posts={posts} />}

        {category.layout === "grid" && (
          <div className="grid">
            {posts.slice(0, 4).map((post) => <Story key={post.id} post={post} />)}
          </div>
        )}

        {category.layout === "lead" && (
          <div className="lead">
            <Story post={first} />
            <div className="stack">
              {others.map((post) => <Story key={post.id} post={post} variant="row" />)}
            </div>
          </div>
        )}

        {category.layout === "list" && (
          <div className="stack">
            {posts.map((post) => <Story key={post.id} post={post} variant="row" />)}
          </div>
        )}
      </section>
    </ScrollReveal>
  );
};

const Home = () => {
  const { site } = useStore();
  const { data, error } = useApi<HomePayload>("/home");

  if (error) return <Failed message={error} />;
  if (!data || !site) return <Loading />;

  const { settings } = site;
  const featured = data.featured.length ? data.featured : data.latest;
  const [hero, ...beside] = featured;

  return (
    <>
      <Masthead name={settings.name} tagline={settings.tagline} issue={settings.issueLabel} />

      {settings.showTicker && data.breaking.length > 0 && <Ticker posts={data.breaking} />}

      {!hero ? (
        <EmptyState
          title="The press is warming up"
          description="No stories are published yet. Sign in and write the first one."
        />
      ) : (
        <div className="hero">
          <Story post={hero} variant="big" />
          <div className="stack">
            {beside.map((post) => <Story key={post.id} post={post} variant="row" />)}
          </div>
        </div>
      )}

      {data.picks.length > 0 && (
        <div className="band">
          <Tear />
          <div className="band-body">
            <div style={{ paddingInline: "1.25rem" }}>
              <SectionTitle title="Editor's scraps" />
              <StoryCarousel posts={data.picks} />
            </div>
          </div>
          <Tear flip />
        </div>
      )}

      <div className="with-aside">
        <div style={{ minWidth: 0 }}>
          <SectionTitle title="Fresh off the press" href="/latest" />
          <div className="grid">
            {data.latest.slice(0, 6).map((post) => <Story key={post.id} post={post} />)}
          </div>

          {data.sections.map((section) => (
            <CategorySection key={section.category.id} {...section} />
          ))}

          {data.videos.length > 0 && (
            <>
              <SectionTitle title="Moving pictures" />
              <div className="grid">
                {data.videos.map((post) => <Story key={post.id} post={post} />)}
              </div>
            </>
          )}
        </div>
        <Aside />
      </div>

      {settings.showNewsletter && (
        <>
          <Divider variant="dashed" spacing="lg" />
          <NewsletterCTA
            variant="inline"
            title="Keep a piece of the paper"
            description="New issues, straight to your inbox. No noise."
            onSubscribe={subscribe}
          />
        </>
      )}
    </>
  );
};

export default Home;
