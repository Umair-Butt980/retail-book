import { Suspense } from "react";
import type { Metadata } from "next";
import { Store } from "lucide-react";
import { SHOP } from "@/lib/shop";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <div className="bg-primary text-primary-foreground flex size-11 items-center justify-center rounded-xl">
            <Store className="size-6" />
          </div>
          <h1 className="text-xl font-semibold">{SHOP.name}</h1>
          <p className="text-muted-foreground text-sm">Sign in to open the counter</p>
        </div>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
