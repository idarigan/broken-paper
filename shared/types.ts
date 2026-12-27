// ============================================
// USERS
// ============================================
export type Role = "reader" | "author" | "editor" | "admin";

export interface User {
  id: string;
  email: string;
  username: string;
  name: string;
  role: Role;
  bio: string;
  avatar: string;
  website: string;
  banned: boolean;
  createdAt: string;
}

export interface Author {
  id: string;
  username: string;
  name: string;
  role: Role;
  bio: string;
  avatar: string;
  website: string;
  posts: number;
  followers: number;
}

// ============================================
// CONTENT
// ============================================
export type PostStatus = "draft" | "pending" | "published";
export type PostFormat = "standard" | "video" | "gallery" | "review";
export type CategoryLayout = "lead" | "grid" | "list" | "carousel";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  color: string;
  position: number;
  onHome: boolean;
  layout: CategoryLayout;
  posts: number;
}

export interface TagItem {
  id: string;
  name: string;
  slug: string;
  posts: number;
}

export interface PostSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover: string;
  status: PostStatus;
  format: PostFormat;
  featured: boolean;
  breaking: boolean;
  editorsPick: boolean;
  views: number;
  readMinutes: number;
  reviewScore: number | null;
  publishedAt: string | null;
  updatedAt: string;
  category: { name: string; slug: string; color: string } | null;
  author: { id: string; name: string; username: string; avatar: string };
  comments: number;
}

export interface Post extends PostSummary {
  content: string;
  categoryId: string;
  videoUrl: string;
  gallery: string[];
  reviewPros: string;
  reviewCons: string;
  allowComments: boolean;
  seoTitle: string;
  seoDescription: string;
  tags: { name: string; slug: string }[];
}

export interface CommentNode {
  id: string;
  author: { name: string; avatar?: string; badge?: string };
  body: string;
  date: string;
  likes: number;
  liked: boolean;
  replies: CommentNode[];
}

export interface ArticlePayload {
  post: Post;
  author: Author & { following: boolean };
  related: PostSummary[];
  previous: PostSummary | null;
  next: PostSummary | null;
  comments: CommentNode[];
  reactions: { id: string; emoji: string; count: number; reacted: boolean }[];
  bookmarked: boolean;
}

// ============================================
// SITE
// ============================================
export interface SiteSettings {
  name: string;
  tagline: string;
  description: string;
  announcement: string;
  issueLabel: string;
  footerNote: string;
  social: { platform: string; url: string }[];
  adImage: string;
  adLink: string;
  showTicker: boolean;
  showNewsletter: boolean;
  allowRegistration: boolean;
  allowGuestComments: boolean;
  moderateComments: boolean;
}

export interface PageItem {
  id: string;
  slug: string;
  title: string;
  content: string;
  published: boolean;
  inFooter: boolean;
}

export interface Poll {
  id: string;
  question: string;
  active: boolean;
  voted: string | null;
  options: { id: string; label: string; votes: number }[];
}

export interface SitePayload {
  settings: SiteSettings;
  categories: Category[];
  pages: { slug: string; title: string }[];
}

export interface HomePayload {
  breaking: PostSummary[];
  featured: PostSummary[];
  latest: PostSummary[];
  picks: PostSummary[];
  videos: PostSummary[];
  sections: { category: Category; posts: PostSummary[] }[];
}

export interface AsidePayload {
  popular: PostSummary[];
  tags: TagItem[];
  comments: {
    id: string;
    name: string;
    body: string;
    slug: string;
    title: string;
  }[];
  poll: Poll | null;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}
