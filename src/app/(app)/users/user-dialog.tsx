"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Check, Loader2 } from "lucide-react";
import { api, errorMessage } from "@/lib/client";
import type { Role, User } from "@/types";

export function UserDialog({
  open,
  onOpenChange,
  user,
  isSelf,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
  /** Changing your own password means proving you know the present one. */
  isSelf?: boolean;
  onSaved: () => void;
}) {
  const [name, setName] = useState(user?.name ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  // The new password stays locked until the present one has been proven.
  const [verified, setVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const locked = Boolean(user) && Boolean(isSelf) && !verified;

  async function verifyCurrent() {
    if (!currentPassword) {
      toast.warning("Enter your current password first");
      return;
    }
    setVerifying(true);
    try {
      await api("/api/auth/verify-password", {
        json: { password: currentPassword },
      });
      setVerified(true);
      toast.success("Password confirmed — you can set a new one");
    } catch (err) {
      setVerified(false);
      toast.error(errorMessage(err));
    } finally {
      setVerifying(false);
    }
  }
  const [role, setRole] = useState<Role>(user?.role ?? "employee");
  const [active, setActive] = useState(user?.active ?? true);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (user) {
        await api(`/api/users/${user._id}`, {
          method: "PATCH",
          json: {
            name,
            role,
            active,
            ...(password ? { password } : {}),
            ...(password && isSelf ? { currentPassword } : {}),
          },
        });
        toast.success("Staff member updated");
      } else {
        await api("/api/users", {
          json: { name, username, password, role, active },
        });
        toast.success("Staff member added");
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {user ? "Edit staff member" : "Add staff member"}
          </DialogTitle>
          <DialogDescription>
            Employees can record stock and make bills. Admins see the full
            books.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="user-name">Full name</Label>
            <Input
              id="user-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="user-username">Username</Label>
            <Input
              id="user-username"
              required
              autoCapitalize="none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={Boolean(user)}
            />
            {user ? (
              <p className="text-muted-foreground text-xs">
                Usernames cannot be changed after creation.
              </p>
            ) : null}
          </div>

          {user && isSelf ? (
            <div className="space-y-2">
              <Label htmlFor="user-current-password">Current password</Label>
              <div className="flex gap-2">
                <Input
                  id="user-current-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter it to unlock the new password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setVerified(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void verifyCurrent();
                    }
                  }}
                  disabled={verified}
                />
                {verified ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setVerified(false);
                      setCurrentPassword("");
                      setPassword("");
                    }}
                  >
                    <Check className="size-4 text-emerald-600" /> Confirmed
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={verifyCurrent}
                    disabled={verifying || !currentPassword}
                  >
                    {verifying ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : null}
                    Verify
                  </Button>
                )}
              </div>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="user-password">
              {user ? "New password" : "Password"}
            </Label>
            <Input
              id="user-password"
              type="password"
              autoComplete="new-password"
              required={!user}
              disabled={locked}
              placeholder={
                locked
                  ? "Confirm your current password first"
                  : user
                    ? "Leave blank to keep the current one"
                    : ""
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={locked ? "bg-muted cursor-not-allowed" : undefined}
            />
            {user && !isSelf ? (
              <p className="text-muted-foreground text-xs">
                Setting this replaces their password — they are not asked for
                the old one.
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label>Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="employee">
                  Employee — bills and stock only
                </SelectItem>
                <SelectItem value="admin">Admin — full access</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between rounded-lg border px-3 py-2">
            <div>
              <Label htmlFor="user-active">Can sign in</Label>
              <p className="text-muted-foreground text-xs">
                Turn off to suspend this login.
              </p>
            </div>
            <Switch
              id="user-active"
              checked={active}
              onCheckedChange={setActive}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : user ? "Save changes" : "Add staff member"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
