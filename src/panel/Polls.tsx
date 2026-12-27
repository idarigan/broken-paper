import { useState } from "react";
import { Button, Card, Input, Progress, Switch, Textarea } from "dara-ui";
import { useApi } from "../lib/api";
import Confirm from "./Confirm";
import { useAction } from "./useAction";
import type { Poll } from "../../shared/types";

const Polls = () => {
  const { data, reload } = useApi<{ polls: Poll[] }>("/admin/polls");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState("");
  const act = useAction(reload);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    const ok = await act("/admin/polls", "POST", {
      question,
      options: options.split("\n").map((o) => o.trim()).filter(Boolean),
    });
    if (ok) {
      setQuestion("");
      setOptions("");
    }
  };

  return (
    <div className="stack">
      <h1>Polls</h1>
      <Card>
        <form className="stack" onSubmit={create}>
          <Input label="Question" fullWidth required value={question} onChange={(e) => setQuestion(e.target.value)} />
          <Textarea label="Answers, one per line (2 to 6)" fullWidth required value={options} onChange={(e) => setOptions(e.target.value)} />
          <Button type="submit">Start poll</Button>
        </form>
      </Card>

      {data?.polls.map((poll) => {
        const total = poll.options.reduce((sum, o) => sum + o.votes, 0);
        return (
          <Card key={poll.id}>
            <div className="stack">
              <div className="row row-between">
                <h3>{poll.question}</h3>
                <span className="row">
                  <Switch label="Live" checked={poll.active} onCheckedChange={(active) => act(`/admin/polls/${poll.id}`, "PATCH", { active })} />
                  <Confirm label="Delete poll" onConfirm={() => act(`/admin/polls/${poll.id}`, "DELETE", undefined, "Deleted")} />
                </span>
              </div>
              {poll.options.map((o) => (
                <div key={o.id}>
                  <span className="muted">{o.label}: {o.votes}</span>
                  <Progress value={o.votes} max={total || 1} size="sm" />
                </div>
              ))}
            </div>
          </Card>
        );
      })}
    </div>
  );
};

export default Polls;
