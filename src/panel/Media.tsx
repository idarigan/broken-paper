import { useRef, useState } from "react";
import { Copy, Upload } from "lucide-react";
import { Button, EmptyState, IconButton, Input, Modal, useToast } from "dara-ui";
import { useApi } from "../lib/api";
import { upload } from "../lib/utils";
import Confirm from "./Confirm";
import { useAction } from "./useAction";

interface MediaItem {
  id: string;
  filename: string;
  url: string;
  size: number;
}

// ============================================
// LIBRARY
// ============================================
const Library = ({ onPick }: { onPick?: (url: string) => void }) => {
  const { data, reload } = useApi<{ media: MediaItem[] }>("/studio/media");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const act = useAction(reload);

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of files) await upload(file);
      reload();
    } catch (error) {
      toast.error((error as Error).message);
    }
    setBusy(false);
  };

  return (
    <div className="stack">
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          void add(event.target.files);
          event.target.value = "";
        }}
      />
      <Button type="button" loading={busy} leftIcon={<Upload size={16} />} onClick={() => input.current?.click()}>
        Upload images
      </Button>

      {data && !data.media.length && <EmptyState title="No images yet" />}

      <div className="media-grid">
        {data?.media.map((item) => (
          <figure key={item.id}>
            <button type="button" onClick={() => onPick?.(item.url)} disabled={!onPick}>
              <img src={item.url} alt={item.filename} loading="lazy" />
            </button>
            <figcaption className="row row-between muted">
              <span>{Math.round(item.size / 1024)} KB</span>
              <span className="row" style={{ gap: 4 }}>
                <IconButton
                  size="sm"
                  label="Copy link"
                  icon={<Copy size={14} />}
                  onClick={() =>
                    navigator.clipboard.writeText(item.url).then(() => toast.success("Link copied"))
                  }
                />
                <Confirm label="Delete image" onConfirm={() => act(`/studio/media/${item.id}`, "DELETE", undefined, "Deleted")} />
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
};

export const MediaPage = () => (
  <div className="stack">
    <h1>Media library</h1>
    <Library />
  </div>
);

// ============================================
// PICKER
// ============================================
export const ImageField = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="stack" style={{ gap: "0.5rem" }}>
      <Input label={label} fullWidth value={value} onChange={(e) => onChange(e.target.value)} placeholder="Paste a link or choose" />
      {value && <img src={value} alt="" className="preview" />}
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        Choose from library
      </Button>
      <MediaPicker
        open={open}
        onClose={() => setOpen(false)}
        onPick={onChange}
      />
    </div>
  );
};

export const MediaPicker = ({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (url: string) => void;
}) => (
  <Modal isOpen={open} onClose={onClose} title="Media library" size="lg">
    {open && (
      <Library
        onPick={(url) => {
          onPick(url);
          onClose();
        }}
      />
    )}
  </Modal>
);
