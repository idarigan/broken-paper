import { useState } from "react";
import { useParams } from "react-router";
import { Button, Card, EmptyState, Input, Prose, Textarea, useToast } from "dara-ui";
import { api, useApi } from "../lib/api";
import { Loading } from "../components/Paper";

// ============================================
// NOT FOUND
// ============================================
export const NotFound = () => (
  <EmptyState
    variant="notFound"
    code="404"
    title="This page was torn out"
    description="The story you are looking for is not in this issue."
    homeHref="/"
    fullPage
  />
);

// ============================================
// STATIC PAGE
// ============================================
export const StaticPage = () => {
  const { slug } = useParams();
  const { data, error } = useApi<{ page: { title: string; content: string } }>(`/pages/${slug}`);

  if (error) return <NotFound />;
  if (!data) return <Loading />;

  return (
    <div className="narrow stack">
      <h1>{data.page.title}</h1>
      <Prose className="article-body" dangerouslySetInnerHTML={{ __html: data.page.content }} />
    </div>
  );
};

// ============================================
// CONTACT
// ============================================
const empty = { name: "", email: "", subject: "", body: "" };

export const Contact = () => {
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const field = (key: keyof typeof empty) => ({
    fullWidth: true,
    required: true,
    value: form[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [key]: event.target.value }),
  });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    await api("/contact", "POST", form).then(
      () => {
        setForm(empty);
        toast.success("Your letter is on its way");
      },
      (error: Error) => toast.error(error.message),
    );
    setBusy(false);
  };

  return (
    <div className="narrow">
      <Card padding="lg">
        <form className="stack" onSubmit={submit}>
          <h1>Send us a letter</h1>
          <Input label="Name" {...field("name")} />
          <Input label="Email" type="email" {...field("email")} />
          <Input label="Subject" {...field("subject")} />
          <Textarea label="Message" rows={6} minLength={10} {...field("body")} />
          <Button type="submit" loading={busy}>Send</Button>
        </form>
      </Card>
    </div>
  );
};
