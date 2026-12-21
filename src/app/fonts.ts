import { Inter, Noto_Serif_Devanagari, Source_Serif_4 } from "next/font/google";

export const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });
export const sourceSerif = Source_Serif_4({ subsets: ["latin", "latin-ext"], variable: "--font-source-serif", display: "swap", style: ["normal", "italic"] });
export const notoDeva = Noto_Serif_Devanagari({ subsets: ["devanagari", "latin"], variable: "--font-noto-deva", display: "swap" });
