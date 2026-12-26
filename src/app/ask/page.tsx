import type { Metadata } from "next";
import { Suspense } from "react";
import { AskClient } from "./AskClient";

export const metadata: Metadata = { title: "Ask Bhagavad Gita", description: "Ask questions in Marathi or English and get answers grounded in verified Bhagavad Gita verses." };

export default function AskPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-serif text-4xl text-navy">Ask Bhagavad Gītā <span lang="mr" className="text-2xl text-muted">· गीतेला विचारा</span></h1>
      <p className="mt-3 max-w-prose text-muted">
        The assistant first finds relevant verses in the verified database, then an AI model explains them. Scripture (the verified Sanskrit)
        and interpretation are always shown separately. It cannot cite a verse that isn’t in the database — any such citation is removed automatically.
      </p>
      <div className="mt-8"><Suspense fallback={<div className="h-40 rounded-xl border border-sand bg-cream" />}><AskClient /></Suspense></div>
    </div>
  );
}
