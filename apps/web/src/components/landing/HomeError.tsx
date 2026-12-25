"use client";

import { useSearchParams } from "next/navigation";
import { SignInError } from "@/components/SignInError";

/** What went wrong with a sign-in that ended up back on the home page. */
export function HomeError() {
  const error = useSearchParams().get("error");
  if (!error) return null;
  return (
    <div className="mx-auto mt-4 w-full max-w-3xl px-6">
      <SignInError code={error} />
    </div>
  );
}
