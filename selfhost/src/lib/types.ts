export type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
export type Mech = { type: string; set?: string; [k: string]: Json | undefined };
export type Opt = { v: string | number; l: string; sw?: string };
export type VOpt = { name: string; values: string[] };
export type Variant = { attrs: Record<string, string>; price: number };
/** Uploaded/scraped media. kind 'animated' = GIF or animated WebP; 'video' = MP4 (+ optional WebM) generated from a GIF or uploaded. */
export type Media = { kind: 'image' | 'animated' | 'video'; src: string; webm?: string; poster?: string; anim?: string; alt?: string; w?: number; h?: number };
export type Photo = { src: string; code: string; ch: string; page: number };

export type Product = {
  slug: string;
  category: string;
  brand: string;
  model: string;
  name: string;
  metaTitle: string;
  short: string;
  intro: string;
  use: string;
  features: string[];
  guide: string;
  specs: [string, string][];
  faq: [string, string][];
  gaps: string;
  source: string;
  sourceLabel?: string;
  variants?: string;
  mech: Mech;
  options?: { angle?: Opt[]; type?: Opt[]; color?: Opt[] } | null;
  vopts?: VOpt[];
  vars?: Variant[];
  price: number;
  priceMax?: number;
  priceDate?: string;
  code?: string;
  series?: string;
  photos?: Photo[];
  images?: string[];
  outOfStock?: boolean;
  media?: Media[];
};

export type Category = { slug: string; name: string; desc: string; families: string[]; parent: string };
export type Brand = {
  slug: string;
  name: string;
  fa: string;
  country?: string;
  founded?: number;
  tagline: string;
  text: string;
  sources: [string, string][];
  tm?: string;
  mt: string;
};
export type Series = { ch: string; fa: string; en: string; file?: string; cover?: string; pages?: number; mb?: number; n?: number };

export type Card = {
  slug: string;
  name: string;
  short: string;
  brandFa: string;
  catName: string;
  price: number;
  priceMax?: number;
  outOfStock?: boolean;
  photo?: string;
  anim?: { kind: 'animated' | 'video' | 'image'; src: string; webm?: string; poster?: string };
  mech: Mech;
};

export type NavCat = { slug: string; name: string; count: number; sub: string[]; subRtl: boolean; desc: string };
