"use client";

import { useState } from "react";
import { MoreVertical, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader, PageShell } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-button";
import { ErrorState, TableSkeleton } from "@/components/shared/states";
import { useFetch } from "@/hooks/use-fetch";
import { api } from "@/lib/client";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { User } from "@/types";
import { UserDialog } from "./user-dialog";

export function UsersScreen({ currentUserId }: { currentUserId: string }) {
  const { data, loading, error, reload } = useFetch<{ users: User[] }>(
    "/api/users",
  );
  const [editing, setEditing] = useState<User | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<User | null>(null);

  const users = data?.users ?? [];
  const refresh = () => void reload({ quiet: true });

  const rowActions = (user: User) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Actions for ${user.name}`}
        >
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onSelect={() => {
            setEditing(user);
            setFormOpen(true);
          }}
        >
          <Pencil className="size-4" /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          disabled={user._id === currentUserId}
          onSelect={() => setDeleting(user)}
        >
          <Trash2 className="size-4" /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <PageShell>
      <PageHeader
        title="Staff"
        description="Who can sign in, and what they are allowed to do."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" /> Add staff
          </Button>
        }
      />

      <Card className="overflow-hidden py-0">
        {loading && !data ? (
          <TableSkeleton rows={3} cols={4} />
        ) : error ? (
          <ErrorState message={error} />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Username</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Added</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow
                      key={user._id}
                      className={cn(!user.active && "opacity-60")}
                    >
                      <TableCell className="font-medium">
                        {user.name}
                        {user._id === currentUserId ? (
                          <span className="text-muted-foreground ml-2 text-xs">
                            (you)
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {user.username}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            user.role === "admin" ? "default" : "secondary"
                          }
                          className="capitalize"
                        >
                          {user.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={user.active ? "secondary" : "destructive"}
                        >
                          {user.active ? "Active" : "Suspended"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {formatDate(user.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        {rowActions(user)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y md:hidden">
              {users.map((user) => (
                <li key={user._id} className="flex items-center gap-3 p-3">
                  <div className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-full">
                    <UserRound className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{user.name}</p>
                    <p className="text-muted-foreground text-xs">
                      {user.username} · {user.role}
                      {user.active ? "" : " · suspended"}
                    </p>
                  </div>
                  {rowActions(user)}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <UserDialog
        key={`${editing?._id ?? "new"}-${formOpen}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        user={editing}
        isSelf={editing?._id === currentUserId}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting ? `Delete ${deleting.name}?` : ""}
        description="Their past bills stay in the records, but the login is removed."
        onConfirm={async () => {
          if (!deleting) return;
          await api(`/api/users/${deleting._id}`, { method: "DELETE" });
          refresh();
        }}
        successMessage="Staff member removed"
      />
    </PageShell>
  );
}
