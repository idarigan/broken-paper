import { useState } from "react";
import { Accordion, Button, Input, Switch, Textarea, useToast } from "dara-ui";
import { api, useApi } from "../lib/api";
import { useStore } from "../lib/store";
import { Loading } from "../components/Paper";
import { ImageField } from "./Media";
import type { SiteSettings } from "../../shared/types";

type TextKey = "name" | "tagline" | "description" | "announcement" | "issueLabel" | "footerNote" | "adLink";
type ToggleKey = "showTicker" | "showNewsletter" | "allowRegistration" | "allowGuestComments" | "moderateComments";

const Form = ({ initial }: { initial: SiteSettings }) => {
  const [form, setForm] = useState(initial);
  const [social, setSocial] = useState(
    initial.social.map((s) => `${s.platform} ${s.url}`).join("\n"),
  );
  const { refreshSite } = useStore();
  const toast = useToast();

  const text = (key: TextKey, label: string) => (
    <Input label={label} fullWidth value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
  );

  const toggle = (key: ToggleKey, label: string) => (
    <Switch label={label} checked={form[key]} onCheckedChange={(value) => setForm((f) => ({ ...f, [key]: value }))} />
  );

  const save = async () => {
    const links = social
      .split("\n")
      .map((line) => line.trim().split(/\s+/))
      .filter((parts) => parts.length === 2)
      .map(([platform, url]) => ({ platform, url }));

    await api("/admin/settings", "PUT", { ...form, social: links }).then(
      () => {
        refreshSite();
        toast.success("Settings saved");
      },
      (error: Error) => toast.error(error.message),
    );
  };

  return (
    <div className="stack">
      <div className="row row-between">
        <h1>Settings</h1>
        <Button onClick={save}>Save settings</Button>
      </div>

      <Accordion
        multiple
        defaultOpenItems={["identity"]}
        items={[
          {
            id: "identity",
            title: "Identity",
            content: (
              <div className="stack">
                {text("name", "Magazine name")}
                {text("tagline", "Tagline")}
                {text("issueLabel", "Issue label")}
                <Textarea label="Description" fullWidth value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                {text("announcement", "Announcement bar, empty hides it")}
                {text("footerNote", "Footer note")}
                <Textarea label="Social links, one per line: name https://link" fullWidth value={social} onChange={(e) => setSocial(e.target.value)} />
              </div>
            ),
          },
          {
            id: "features",
            title: "Features",
            content: (
              <div className="stack">
                {toggle("showTicker", "Breaking news ticker")}
                {toggle("showNewsletter", "Newsletter boxes")}
                {toggle("allowRegistration", "Open sign up")}
                {toggle("allowGuestComments", "Guests can comment")}
                {toggle("moderateComments", "Review comments before they show")}
              </div>
            ),
          },
          {
            id: "ads",
            title: "Advertising",
            content: (
              <div className="stack">
                <ImageField label="Sidebar ad image" value={form.adImage} onChange={(adImage) => setForm((f) => ({ ...f, adImage }))} />
                {text("adLink", "Ad link")}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};

const Settings = () => {
  const { data } = useApi<{ settings: SiteSettings }>("/admin/settings");
  return data ? <Form initial={data.settings} /> : <Loading />;
};

export default Settings;
