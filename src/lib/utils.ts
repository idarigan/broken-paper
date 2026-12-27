import { api } from "./api";
import type { Role, User } from "../../shared/types";

// ============================================
// TEXT
// ============================================
export const formatDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date(value))
    : "Unpublished";

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const ranks: Role[] = ["reader", "author", "editor", "admin"];

export const can = (user: User | null, role: Role) =>
  Boolean(user) && ranks.indexOf(user!.role) >= ranks.indexOf(role);

export const videoEmbed = (url: string) => {
  const youtube = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/,
  );
  if (youtube) return `https://www.youtube-nocookie.com/embed/${youtube[1]}`;

  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : null;
};

// ============================================
// UPLOADS
// ============================================
const shrink = async (file: File, max = 1600) => {
  if (file.type === "image/gif") return file;

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.84),
  );
  if (!blob) return file;

  const extension = blob.type.split("/")[1];
  return new File([blob], file.name.replace(/\.\w+$/, `.${extension}`), {
    type: blob.type,
  });
};

export const upload = async (file: File) => {
  const form = new FormData();
  form.append("file", await shrink(file));
  return api<{ id: string; url: string }>("/studio/media", "POST", form);
};
